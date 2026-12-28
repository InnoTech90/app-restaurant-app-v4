import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SQLite from "expo-sqlite";
import { DatabaseInitializer } from "./DatabaseInitializer";
import { DatabaseSchema } from "./DatabaseSchema";

let db = null;
let dbPromise = null;
let schemaInitPromise = null;

// Cola global
let queue = Promise.resolve();

// Estadísticas
let operationId = 0;

export async function getDb() {
  if (db) {
    return db;
  }

  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync("APP_RESTAURANT_DB.db");
  }

  try {
    db = await dbPromise;

    return db;
  } catch (error) {
    console.error("❌ Error abriendo SQLite", error);

    db = null;
    dbPromise = null;

    throw error;
  }
}

/**
 * Inicializa el esquema de base de datos.
 * Debe llamarse después de autenticarse y antes de usar datos.
 * Es seguro llamarla múltiples veces - la inicialización ocurre una sola vez.
 */
export async function initializeSchema() {
  if (!schemaInitPromise) {
    schemaInitPromise = (async () => {
      try {
        console.log("🔧 Inicializando esquema de base de datos...");
        const database = await getDb();
        const result = await DatabaseInitializer.initialize(database);
        console.log("✅ Esquema inicializado correctamente", result);
        return result;
      } catch (error) {
        console.error("❌ Error al inicializar esquema:", error);
        schemaInitPromise = null;
        throw error;
      }
    })();
  }

  const result = await schemaInitPromise;
  const database = await getDb();
  await DatabaseInitializer.ensureDefaultData(database);
  return result;
}

async function clearAllTables(database) {
  const tables = DatabaseSchema.getTableCreationOrder()
    .map((table) => table.name)
    .filter((tableName) => tableName !== "_SCHEMA_VERSION")
    .reverse();

  await database.execAsync("BEGIN TRANSACTION");
  try {
    for (const tableName of tables) {
      await database.runAsync(`DELETE FROM "${tableName}"`);
    }
    await database.execAsync("COMMIT");
  } catch (error) {
    await database.execAsync("ROLLBACK");
    throw error;
  }
}

export async function clearLocalTables() {
  return withDb("clearLocalTables", async (database) => {
    await clearAllTables(database);
    await DatabaseInitializer.ensureDefaultData(database);
    await AsyncStorage.multiRemove(["MesaSeleccionada", "montoRecibido"]);
    console.log("✅ Tablas locales limpiadas correctamente");
  });
}

/**
 * Elimina los datos locales y conserva las tablas para que la siguiente
 * autenticación pueda descargarlos nuevamente desde la API.
 */
export async function resetLocalData() {
  return withDb("resetLocalData", async (database) => {
    await clearAllTables(database);
    // DELETE solo marca las páginas como libres: VACUUM quita los datos del archivo.
    await database
      .execAsync("VACUUM")
      .catch((error) => console.warn("VACUUM omitido:", error?.message));

    await AsyncStorage.multiRemove([
      "deviceKey",
      "qrCode",
      "branchId",
      "AuthHeaderTitulo",
      "caja_historial_ocultos",
      "ultimoDiaBienvenida",
      "MesaSeleccionada",
      "montoRecibido",
      "authData",
      "gerenteSesion",
      "versionSucursal",
    ]);

    console.log("✅ Datos locales eliminados correctamente");
  });
}

export function withDb(name = "", operation) {
  const currentOperation = ++operationId;
  const encolada = Date.now();

  queue = queue
    .catch(() => {})
    .then(async () => {
      const start = Date.now();

      try {
        const database = await getDb();

        const result = await operation(database);

        // Diagnóstico (solo desarrollo): operaciones lentas o que esperaron
        // mucho en la cola global. Ayuda a ubicar cuellos de botella con
        // cargas pesadas.
        if (__DEV__) {
          const dura = Date.now() - start;
          const espera = start - encolada;
          if (dura > 500 || espera > 1500) {
            console.warn(`[DB lenta] ${name} | ${dura}ms ejecutando | ${espera}ms en cola`);
          }
        }

        return result;
      } catch (error) {
        if (__DEV__) {
          console.warn(
            `SQL ERROR #${currentOperation} | ${Date.now() - start}ms`,
            error?.message ?? error,
          );
        }

        throw error;
      }
    });

  return queue;
}
