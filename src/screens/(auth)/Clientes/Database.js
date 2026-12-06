import AsyncStorage from "@react-native-async-storage/async-storage";
import { withDb } from "../../../utils/db";

export class Database {
  static async getClientes() {
    const qrData = await AsyncStorage.getItem("qrCode");
    return withDb("Clientes.getClientes", (db) =>
      db.getAllAsync(
        `
        SELECT * FROM CLIENTES
        WHERE SUCURSAL = ?
        -- Los inactivos también se listan (al final) para poder reactivarlos;
        -- antes, al sincronizarse, desaparecían como si se hubieran borrado.
        ORDER BY COALESCE(ACTIVO, 1) DESC, NOMBRE ASC
        `,
        [qrData],
      ),
    );
  }

  static async insertCliente(cliente) {
    const qrData = await AsyncStorage.getItem("qrCode");
    return withDb("Clientes.insertCliente", (db) =>
      db.runAsync(
        `INSERT INTO CLIENTES
                    (NOMBRE, TELEFONO, CORREO, DIRECCION, CIUDAD, ESTADO, WHATSAPP, NOTAS, DESCRIPCION, DINNER_KEY, SUCURSAL, SINCRONIZADO)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        [
          cliente.nombre,
          cliente.telefono ?? null,
          cliente.correo ?? null,
          cliente.direccion ?? null,
          cliente.ciudad ?? null,
          cliente.estado ?? null,
          cliente.whatsapp ?? null,
          cliente.notas ?? null,
          cliente.descripcion ?? null,
          0,
          qrData,
        ],
      ),
    );
  }

  static async updateCliente(id, cliente) {
    const data = {
      nombre: cliente.nombre,
      telefono: cliente.telefono ?? null,
      correo: cliente.correo ?? null,
      direccion: cliente.direccion ?? null,
      estado: cliente.estado ?? null,
      whatsapp: cliente.whatsapp ?? null,
      notas: cliente.notas ?? null,
      descripcion: cliente.descripcion ?? null,
      // null = no cambia el estado; true/false = activo/inactivo.
      activo: cliente.activo == null ? null : cliente.activo ? 1 : 0,
    };

    return withDb("Clientes.updateCliente", (db) =>
      db.runAsync(
        `
        UPDATE CLIENTES
        SET
          NOMBRE = ?,
          TELEFONO = ?,
          CORREO = ?,
          DIRECCION = ?,
          ESTADO = ?,
          WHATSAPP = ?,
          NOTAS = ?,
          DESCRIPCION = ?,
          ACTIVO = COALESCE(?, ACTIVO),
          SINCRONIZADO = 0
        WHERE ID = ?
      `,
        [
          data.nombre,
          data.telefono,
          data.correo,
          data.direccion,
          data.estado,
          data.whatsapp,
          data.notas,
          data.descripcion,
          data.activo,
          id,
        ],
      ),
    );
  }

  /** Clientes con SINCRONIZADO = 0 (editados, creados o inactivados localmente) */
  static async getClientesPendientes() {
    return withDb("Clientes.getClientesPendientes", (db) =>
      db.getAllAsync(
        `SELECT ID, UUID, NOMBRE, TELEFONO, CORREO, DIRECCION,
                CIUDAD, ESTADO, WHATSAPP, DESCRIPCION, SUCURSAL, ACTIVO
         FROM CLIENTES WHERE COALESCE(SINCRONIZADO, 0) = 0`,
      ),
    );
  }

  /** UUID del negocio (para el campo businessId del payload) */
  static async getBusinessId() {
    return withDb("Clientes.getBusinessId", async (db) => {
      const row = await db.getFirstAsync(`SELECT UUID FROM NEGOCIO LIMIT 1`);
      return row?.UUID ?? null;
    });
  }

  /** UUID real de la sucursal asociado al código QR de la sesión actual. */
  static async getSucursalId() {
    const qrCode = await AsyncStorage.getItem("qrCode");

    if (!qrCode) return null;

    return withDb("Clientes.getSucursalId", async (db) => {
      const row = await db.getFirstAsync(
        `SELECT UUID FROM SUCURSAL WHERE CODIGO_QR = ? LIMIT 1`,
        [qrCode],
      );
      return row?.UUID ?? null;
    });
  }

  /** Marca como SINCRONIZADO = 1 por UUID (clientes que ya existían en servidor) */
  static async marcarSincronizadosPorUUID(uuids) {
    if (!uuids?.length) return;
    const ph = uuids.map(() => "?").join(",");
    return withDb("Clientes.marcarSincronizadosPorUUID", (db) =>
      db.runAsync(
        `UPDATE CLIENTES SET SINCRONIZADO = 1 WHERE UUID IN (${ph})`,
        uuids,
      ),
    );
  }

  /** Elimina clientes locales sin UUID (recién creados, ya enviados al servidor) */
  /**
   * Tras subir clientes nuevos y descargar los del servidor: pasa cada
   * comanda que apuntaba al cliente local (sin UUID) al mismo cliente ya
   * descargado (mismo nombre, teléfono y correo) y borra el registro local.
   * Si no se encuentra pareja, el local se conserva marcado como
   * sincronizado para no reenviarlo ni perder el nombre en la comanda.
   */
  static async reenlazarClientesNuevos(locales) {
    if (!locales?.length) return;
    return withDb("Clientes.reenlazarClientesNuevos", async (db) => {
      for (const c of locales) {
        const par = await db.getFirstAsync(
          `SELECT ID FROM CLIENTES
            WHERE UUID IS NOT NULL
              AND TRIM(NOMBRE) = TRIM(?)
              AND IFNULL(TRIM(TELEFONO), '') = IFNULL(TRIM(?), '')
              AND IFNULL(TRIM(CORREO), '') = IFNULL(TRIM(?), '')
            ORDER BY ID DESC LIMIT 1`,
          [c.NOMBRE ?? "", c.TELEFONO ?? "", c.CORREO ?? ""],
        );
        if (par?.ID) {
          await db.runAsync(
            `UPDATE COMANDA SET ID_CLIENTE = ? WHERE ID_CLIENTE = ?`,
            [par.ID, c.ID],
          );
          await db.runAsync(`DELETE FROM CLIENTES WHERE ID = ? AND UUID IS NULL`, [c.ID]);
        } else {
          await db.runAsync(
            `UPDATE CLIENTES SET SINCRONIZADO = 1 WHERE ID = ? AND UUID IS NULL`,
            [c.ID],
          );
        }
      }
    });
  }

  static async eliminarClientesSinUUID() {
    return withDb("Clientes.eliminarClientesSinUUID", (db) =>
      db.runAsync(`DELETE FROM CLIENTES WHERE UUID IS NULL`),
    );
  }

  static async reactivarCliente(id) {
    if (id == null) return;
    return withDb("Clientes.reactivarCliente", (db) =>
      db.runAsync(
        `UPDATE CLIENTES SET ACTIVO = 1, SINCRONIZADO = 0 WHERE ID = ?`,
        [id],
      ),
    );
  }

  static async inactivarCliente(id) {
    if (id == null) return;
    return withDb("Clientes.inactivarCliente", (db) =>
      db.runAsync(
        `UPDATE CLIENTES SET ACTIVO = 0, SINCRONIZADO = 0 WHERE ID = ?`,
        [id],
      ),
    );
  }
}
