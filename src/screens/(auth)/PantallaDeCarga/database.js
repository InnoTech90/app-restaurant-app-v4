import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Device from "expo-device";
import { DeviceEventEmitter } from "react-native";
import { getDb, withDb } from "../../../utils/db";
import { guardarLogoLocal } from "../../../utils/logoSucursal";

export const SUCURSAL_INFO_UPDATED_EVENT = "sucursal-info-updated";

const normalizeNip = (value) => {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

/** Nombre legible del dispositivo físico (expo-device). */
const obtenerNombreDispositivoLocal = () => {
  const candidatos = [
    Device.deviceName,
    Device.modelName,
    [Device.brand, Device.modelName].filter(Boolean).join(" "),
  ];
  for (const c of candidatos) {
    const nombre = String(c ?? "").trim();
    if (nombre) return nombre;
  }
  return "Dispositivo";
};

const CONFIGURACIONES_DEFAULTS = {
  abiertoPedidos: 1,
  imprimirFicha: 1,
  soloProductosNuevos: 0,
  idTamanoFuente: 2, // Mediana: la misma de la vista previa del panel
  costoEnvio: 0,
  impuestos: 0,
  descuentos: 0,
  idFormatoPago: 1,
  protegerVentas: 0,
  nipFinalizarTicket: 1,
  modoRestrictivo: 0,
  habilitarEdicionTicket: 1,
  bienvenidaInicioDia: 1,
};

const toFlag01 = (value) => {
  if (value === true || value === 1 || value === "1") return 1;
  if (value === false || value === 0 || value === "0") return 0;
  return null;
};

const resolverFlagReceivesOrders = (device) => {
  if (!device || typeof device !== "object") return null;
  if ("flagReceivesOrders" in device) {
    return toFlag01(device.flagReceivesOrders);
  }
  if ("receivesOrders" in device) return toFlag01(device.receivesOrders);
  if ("flag_receives_orders" in device) {
    return toFlag01(device.flag_receives_orders);
  }
  if ("RECIBE_PEDIDOS" in device) return toFlag01(device.RECIBE_PEDIDOS);
  return null;
};

/**
 * Database
 * IMPORTANTE: No crea tablas aquí. Las tablas son creadas por DatabaseInitializer.
 * Este archivo solo se encarga de INSERTAR/ACTUALIZAR datos desde la API.
 */
export class Database {
  static getConfigContextFromGeneral(data) {
    const { branch, business } = data ?? {};
    return {
      idSucursal: branch?.qrCode ?? null,
      nip: normalizeNip(business?.nip ?? business?.NIP),
    };
  }

  /**
   * Asegura fila en CONFIGURACIONES para la sucursal.
   * Siempre crea la fila (aunque el NIP aún no venga); actualiza NIP cuando sí llega.
   * Actualiza NOMBRE_DISPOCITIVO si viene nombre real o si aún está el default.
   */
  static async persistNipConfiguracion(
    db,
    { idSucursal, nip, nombreDispositivo, abiertoPedidos } = {},
  ) {
    if (!idSucursal) return;

    const nipValor = normalizeNip(nip);
    const nombre =
      String(nombreDispositivo ?? "").trim() ||
      obtenerNombreDispositivoLocal();
    const abiertoPedidosValor = toFlag01(abiertoPedidos);
    const d = CONFIGURACIONES_DEFAULTS;

    await db.runAsync(
      `INSERT INTO CONFIGURACIONES (
        ID_SUCURSAL, NOMBRE_DISPOCITIVO, ABIERTO_PEDIDOS, IMPRIMIR_FICHA,
        SOLO_PRODUCTOS_NUEVOS, ID_TAMAÑO_FUENTE, COSTO_ENVIO, IMPUESTOS,
        DESCUENTOS, ID_FORMATO_PAGO, PROTEGER_VENTAS, NIP_FINALIZAR_TICKET,
        MODO_RESTRICTIVO, HABILITAR_EDICION_TICKET, BIENVENIDA_INICIO_DIA, NIP
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(ID_SUCURSAL) DO UPDATE SET
        NOMBRE_DISPOCITIVO = COALESCE(excluded.NOMBRE_DISPOCITIVO, CONFIGURACIONES.NOMBRE_DISPOCITIVO),
        ABIERTO_PEDIDOS = COALESCE(excluded.ABIERTO_PEDIDOS, CONFIGURACIONES.ABIERTO_PEDIDOS),
        NIP = COALESCE(excluded.NIP, CONFIGURACIONES.NIP)`,
      [
        idSucursal,
        nombre,
        abiertoPedidosValor ?? d.abiertoPedidos,
        d.imprimirFicha,
        d.soloProductosNuevos,
        d.idTamanoFuente,
        d.costoEnvio,
        d.impuestos,
        d.descuentos,
        d.idFormatoPago,
        d.protegerVentas,
        d.nipFinalizarTicket,
        d.modoRestrictivo,
        d.habilitarEdicionTicket,
        d.bienvenidaInicioDia,
        nipValor,
      ],
    );

    if (abiertoPedidosValor != null) {
      await db.runAsync(
        `UPDATE CONFIGURACIONES SET ABIERTO_PEDIDOS = ? WHERE ID_SUCURSAL = ?`,
        [abiertoPedidosValor, idSucursal],
      );
    }
  }

  /**
   * Sucursal + negocio + logo. Lo usan la carga general y la actualización por
   * `X-Branch-Version` (utils/http/versionSucursal.js) cuando se edita algo en
   * el panel. Logo: el de la sucursal o, si no tiene, el del negocio (copia local).
   */
  static async guardarSucursalYNegocio(db, branch, business) {
    if (!branch?.id) return;
    const logoAnterior = (
      await db.getFirstAsync(`SELECT LOGO FROM SUCURSAL WHERE UUID = ?`, [branch.id]).catch(() => null)
    )?.LOGO ?? null;
    const logoLocal = await guardarLogoLocal(
      branch.logo || business?.logo || null,
      logoAnterior,
    );

    await db.runAsync(
      `INSERT INTO SUCURSAL (UUID, NOMBRE, DESCRIPCION, CODIGO_QR, DIRECCION, LAT, LNG, TELEFONO, WHATSAPP, FACEBOK, INSTAGRAM, TIKTOK, TWITTER, WEBSITE, LOGO, TICKET_MENSAJE, TICKET_OPCIONES)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(UUID) DO UPDATE SET
         NOMBRE = excluded.NOMBRE,
         DESCRIPCION = excluded.DESCRIPCION,
         CODIGO_QR = excluded.CODIGO_QR,
         DIRECCION = excluded.DIRECCION,
         LAT = excluded.LAT,
         LNG = excluded.LNG,
         TELEFONO = excluded.TELEFONO,
         WHATSAPP = excluded.WHATSAPP,
         FACEBOK = excluded.FACEBOK,
         INSTAGRAM = excluded.INSTAGRAM,
         TIKTOK = excluded.TIKTOK,
         TWITTER = excluded.TWITTER,
         WEBSITE = excluded.WEBSITE,
         LOGO = excluded.LOGO,
         TICKET_MENSAJE = excluded.TICKET_MENSAJE,
         TICKET_OPCIONES = excluded.TICKET_OPCIONES`,
      [
        branch.id,
        branch.name,
        branch.description,
        branch.qrCode,
        branch.address,
        branch.location?.latitude ?? null,
        branch.location?.longitude ?? null,
        branch.contact?.phoneNumber ?? null,
        branch.contact?.whatsapp ?? null,
        branch.socialMedia?.facebook ?? null,
        branch.socialMedia?.instagram ?? null,
        branch.socialMedia?.tiktok ?? null,
        branch.socialMedia?.twitter ?? null,
        branch.socialMedia?.website ?? null,
        logoLocal,
        branch.ticketMessage ?? null,
        branch.ticketSettings ? JSON.stringify(branch.ticketSettings) : null,
      ],
    );
    // Una sola sucursal por dispositivo: quitar filas de sesiones anteriores.
    await db.runAsync(`DELETE FROM SUCURSAL WHERE UUID <> ?`, [branch.id]);

    if (business?.id) {
      await db.runAsync(
        `INSERT INTO NEGOCIO (UUID, NOMBRE_NEGOCIO, RAZON_SOCIAL, RFC, TELEFONO, CODIGO_POSTAL, DIRECCION, LOGO, NOTIFICAR_INVENTARIO, ESTATUS)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(UUID) DO UPDATE SET
           NOMBRE_NEGOCIO = excluded.NOMBRE_NEGOCIO,
           RAZON_SOCIAL = excluded.RAZON_SOCIAL,
           RFC = excluded.RFC,
           TELEFONO = excluded.TELEFONO,
           CODIGO_POSTAL = excluded.CODIGO_POSTAL,
           DIRECCION = excluded.DIRECCION,
           LOGO = excluded.LOGO,
           NOTIFICAR_INVENTARIO = excluded.NOTIFICAR_INVENTARIO,
           ESTATUS = excluded.ESTATUS`,
        [
          business.id,
          business.businessName,
          business.companyName,
          business.rfc,
          business.phoneNumber,
          business.zipCode,
          business.address,
          logoLocal,
          business.notifyInventory ? 1 : 0,
          business.status,
        ],
      );
      await db.runAsync(`DELETE FROM NEGOCIO WHERE UUID <> ?`, [business.id]);
    }

    DeviceEventEmitter.emit(SUCURSAL_INFO_UPDATED_EVENT, {
      nombre: branch.name ?? null,
      logo: logoLocal ?? "",
    });
  }

  /** Solo sucursal y negocio (cuando cambia `X-Branch-Version`). */
  static async actualizarSucursalYNegocio(data) {
    const payload =
      data?.device || data?.branch ? data : (data?.data ?? data ?? {});
    return withDb("PantallaDeCarga.actualizarSucursalYNegocio", (db) =>
      Database.guardarSucursalYNegocio(db, payload.branch, payload.business),
    );
  }

  /**
   * Inserta datos generales (dispositivo, sucursal, negocio, plan, etc.)
   * Sin crear tablas - asume que ya existen
   */
  static async generalModel(data) {
    const db = await getDb();

    const payload =
      data?.device || data?.branch ? data : (data?.data ?? data ?? {});
    const { device, branch, business, plan, printPoints } = payload;
    const idSucursal = branch?.qrCode ?? (await AsyncStorage.getItem("qrCode"));
    const nipNegocio = normalizeNip(business?.nip ?? business?.NIP);
    const flagReceivesOrders = resolverFlagReceivesOrders(device);

    // Mantener AsyncStorage alineado con el QR de la API (NipModal filtra por este valor).
    if (branch?.qrCode) {
      await AsyncStorage.setItem("qrCode", String(branch.qrCode));
    }

    // Insertar punto de impresión por defecto si no existe
    await db.runAsync(
      `INSERT INTO PUNTOS_IMPRESION (UUID, NOMBRE, ID_SUCURSAL)
       VALUES (?, ?, ?)
       ON CONFLICT(UUID) DO UPDATE SET
         NOMBRE = excluded.NOMBRE,
         ID_SUCURSAL = excluded.ID_SUCURSAL`,
      ["PRIMER_PUNTO", "Caja", branch.id],
    );

    // Insertar puntos de impresión adicionales
    if (Array.isArray(printPoints) && printPoints.length > 0) {
      for (const pp of printPoints) {
        await db.runAsync(
          `INSERT INTO PUNTOS_IMPRESION (UUID, NOMBRE, ID_SUCURSAL)
           VALUES (?, ?, ?)
           ON CONFLICT(UUID) DO UPDATE SET
             NOMBRE = excluded.NOMBRE,
             ID_SUCURSAL = excluded.ID_SUCURSAL`,
          [pp.id, pp.name, branch.id],
        );
      }
    }

    // Insertar / actualizar dispositivo
    const nombreDevice =
      String(device?.name ?? "").trim() || obtenerNombreDispositivoLocal();

    await db.runAsync(
      `INSERT INTO DEVICE (UUID, NOMBRE, DEVICE_KEY, RECIBE_PEDIDOS, ESTATUS, ACTIVO)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(UUID) DO UPDATE SET
         NOMBRE = excluded.NOMBRE,
         DEVICE_KEY = excluded.DEVICE_KEY,
         RECIBE_PEDIDOS = excluded.RECIBE_PEDIDOS,
         ESTATUS = excluded.ESTATUS,
         ACTIVO = excluded.ACTIVO`,
      [
        device.id,
        nombreDevice,
        device.deviceKey,
        flagReceivesOrders ?? 0,
        device.status,
        1,
      ],
    );

    if (branch?.id) {
      await AsyncStorage.setItem("branchId", String(branch.id));
    }

    await Database.guardarSucursalYNegocio(db, branch, business);

    // Insertar plan
    await db.runAsync(
      `INSERT OR IGNORE INTO PLAN (UUID, NOMBRE, COSTO, CANTIDAD_DISPOSITIVOS) VALUES (?, ?, ?, ?)`,
      [plan.id, plan.name, plan.cost, plan.deviceCount],
    );

    // Insertar métodos de pago
    // Soporta payload general ({ paymentMethods: [...] }) y formatos legacy
    const metodos = Array.isArray(payload?.paymentMethods)
      ? payload.paymentMethods
      : Array.isArray(payload?.data?.paymentMethods)
        ? payload.data.paymentMethods
        : Array.isArray(data?.paymentMethods)
          ? data.paymentMethods
          : [];

    for (const metodo of metodos) {
      if (!metodo?.id || !metodo?.name) continue;
      await db.runAsync(
        `INSERT OR IGNORE INTO METODO_PAGO (UUID, NOMBRE, ACTIVO, ICONO) VALUES (?, ?, ?, ?)`,
        [
          metodo.id,
          metodo.name,
          (metodo.active ?? metodo.activo ?? true) ? 1 : 0,
          metodo.icon ?? metodo.icono ?? null,
        ],
      );
    }

    const inventoryMovementTypes =
      payload?.inventoryMovementTypes ?? data?.inventoryMovementTypes;
    if (
      Array.isArray(inventoryMovementTypes) &&
      inventoryMovementTypes.length > 0
    ) {
      for (const tipo of inventoryMovementTypes) {
        if (!tipo?.id || !tipo?.code) continue;
        await db.runAsync(
          `INSERT OR REPLACE INTO TIPO_MOVIMIENTO_INVENTARIO (UUID, NOMBRE, CODE, FACTOR) VALUES (?, ?, ?, ?)`,
          [tipo.id, tipo.name, tipo.code, tipo.factor ?? 1],
        );
      }
    }

    await Database.managersModel(db, payload?.managers ?? data?.managers);

    await Database.persistNipConfiguracion(db, {
      idSucursal,
      nip: nipNegocio,
      nombreDispositivo: nombreDevice,
      abiertoPedidos: flagReceivesOrders,
    });

    if (flagReceivesOrders != null) {
      await db.runAsync(
        `UPDATE CONFIGURACIONES SET ABIERTO_PEDIDOS = ? WHERE ID_SUCURSAL = ?`,
        [flagReceivesOrders, idSucursal],
      );
    } else {
      await db.runAsync(
        `UPDATE CONFIGURACIONES
         SET ABIERTO_PEDIDOS = COALESCE(
           (SELECT RECIBE_PEDIDOS FROM DEVICE WHERE ACTIVO = 1 LIMIT 1),
           ABIERTO_PEDIDOS
         )
         WHERE ID_SUCURSAL = ?`,
        [idSucursal],
      );
    }

    // Categorías y conceptos de gasto vienen en general.expenseGroups
    await Database.gastosModel(payload?.expenseGroups ?? data?.expenseGroups);

  }

  /**
   * Sincroniza gerentes y sus permisos desde /devices/general.
   * Reemplaza el snapshot local para reflejar altas/bajas del API.
   */
  static async managersModel(db, managers) {
    if (!Array.isArray(managers)) {
      return;
    }

    await db.runAsync(`DELETE FROM GERENTE_PERMISOS`);
    await db.runAsync(`DELETE FROM GERENTES`);

    let gerentesCount = 0;
    let permisosCount = 0;

    for (const manager of managers) {
      if (!manager?.id) continue;

      const nip =
        manager.nip != null && manager.nip !== "" ? String(manager.nip) : null;

      await db.runAsync(
        `INSERT INTO GERENTES (UUID, NAME, NIP, ACTIVO) VALUES (?, ?, ?, 1)`,
        [manager.id, manager.name ?? null, nip],
      );
      gerentesCount++;

      const permisos = Array.isArray(manager.permissions)
        ? manager.permissions
        : [];

      for (const permiso of permisos) {
        const keyword = permiso?.keyWord ?? permiso?.keyword ?? null;
        if (!keyword) continue;

        await db.runAsync(
          `INSERT OR IGNORE INTO GERENTE_PERMISOS (ID_GERENTE, NOMBRE, KEYWORD)
           VALUES (?, ?, ?)`,
          [manager.id, permiso.name ?? null, String(keyword)],
        );
        permisosCount++;
      }
    }

  }

  /**
   * Inserta datos de mesas
   * Sin crear tablas - asume que MESA ya existe
   */
  static async mesasModel(data) {
    const qrData = await AsyncStorage.getItem("qrCode");
    const db = await getDb();

    if (!Array.isArray(data?.data)) {
      return;
    }

    // Marcar mesas existentes como inactivas (si la lista viene vacía, quedan
    // todas inactivas: se dieron de baja en el panel o la sucursal no tiene).
    await db.runAsync(`UPDATE MESA SET ACTIVO = 0 WHERE ID_SUCURSAL = ?`, [
      qrData,
    ]);

    if (data.data.length === 0) {
      return;
    }

    // Insertar o actualizar mesas existentes por UUID para reflejar cambios como nombre,
    // descripción u otras propiedades sin duplicar registros.
    for (const mesa of data.data) {
      await db.runAsync(
        `INSERT INTO MESA (UUID, ID_SUCURSAL, NOMBRE, DESCRIPCION, ESTATUS, ACTIVO)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(UUID) DO UPDATE SET
           ID_SUCURSAL = excluded.ID_SUCURSAL,
           NOMBRE = excluded.NOMBRE,
           DESCRIPCION = excluded.DESCRIPCION,
           ESTATUS = excluded.ESTATUS,
           ACTIVO = excluded.ACTIVO`,
        [
          mesa.id,
          qrData,
          mesa.name,
          mesa.description,
          0,
          mesa.active === "activo" ? 1 : 0,
        ],
      );
    }

  }

  /**
   * Reemplaza el menú de la tablet por el que manda el servidor (el mismo de
   * "Editar menú"). Todo va en una sola transacción: o queda el menú nuevo
   * completo o se queda el anterior, nunca a medias.
   * POSICION se guarda como el índice en que llega cada elemento: el servidor
   * ya los manda ordenados como el panel, así el orden es idéntico aunque haya
   * posiciones vacías o repetidas.
   */
  static async menuModel(data) {
    const { menuId, menuGroups } = data?.data ?? {};
    if (!menuId || !Array.isArray(menuGroups)) return;

    return withDb("PantallaDeCarga.menuModel", async (db) => {
      await db.withTransactionAsync(async () => {
        await Database.guardarMenu(db, menuId, menuGroups);
      });
    });
  }

  static async guardarMenu(db, menuId, menuGroups) {
    // UUIDs que manda el servidor: lo que no esté aquí se dio de baja, se movió
    // de menú o es de otra sucursal y debe salir de la tablet.
    const vivos = { grupos: [], articulos: [], gruposComp: [], complementos: [] };

    await db.runAsync(`INSERT OR IGNORE INTO MENU (UUID) VALUES (?)`, [menuId]);

    for (const [iGrupo, grupo] of menuGroups.entries()) {
      vivos.grupos.push(grupo.id);
      await db.runAsync(
        `INSERT INTO GRUPO_ARTICULOS (UUID, ID_MENU, NOMBRE, DESCRIPCION, POSICION)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(UUID) DO UPDATE SET
           ID_MENU = excluded.ID_MENU,
           NOMBRE = excluded.NOMBRE,
           DESCRIPCION = excluded.DESCRIPCION,
           POSICION = excluded.POSICION`,
        [grupo.id, menuId, grupo.name, grupo.description ?? null, iGrupo],
      );

      for (const [iArt, articulo] of (grupo.articles || []).entries()) {
        vivos.articulos.push(articulo.id);
        await db.runAsync(
          `INSERT INTO ARTICULO
             (UUID, ID_GRUPO, NOMBRE, NOMBRE_CORTO, DESCRIPCION, PRECIO,
              MENU_DIGITAL, PUNTO_IMPRESION, URL_IMAGEN, TIPO_INVENTARIO,
              POSICION, ORIGEN)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(UUID) DO UPDATE SET
             ID_GRUPO = excluded.ID_GRUPO,
             NOMBRE = excluded.NOMBRE,
             NOMBRE_CORTO = excluded.NOMBRE_CORTO,
             DESCRIPCION = excluded.DESCRIPCION,
             PRECIO = excluded.PRECIO,
             MENU_DIGITAL = excluded.MENU_DIGITAL,
             PUNTO_IMPRESION = excluded.PUNTO_IMPRESION,
             URL_IMAGEN = excluded.URL_IMAGEN,
             TIPO_INVENTARIO = excluded.TIPO_INVENTARIO,
             POSICION = excluded.POSICION,
             ORIGEN = excluded.ORIGEN`,
          [
            articulo.id,
            grupo.id,
            articulo.name,
            articulo.shortName ?? null,
            articulo.description ?? null,
            articulo.price,
            articulo.flagMenuDigital ? 1 : 0,
            articulo.printPointId ?? null,
            articulo.imageUrl ?? null,
            articulo.inventoryType ?? null,
            iArt,
            articulo.source ?? null,
          ],
        );

        for (const [iGc, grupoComp] of (articulo.complementGroups || []).entries()) {
          vivos.gruposComp.push(grupoComp.id);
          await db.runAsync(
            `INSERT INTO GRUPO_COMPLEMENTOS
               (UUID, ID_ARTICULO, NOMBRE, DESCRIPCION, MULTIPLE,
                MIN_SELECCION, MAX_SELECCION, REQUERIDO, POSICION)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(UUID) DO UPDATE SET
               ID_ARTICULO = excluded.ID_ARTICULO,
               NOMBRE = excluded.NOMBRE,
               DESCRIPCION = excluded.DESCRIPCION,
               MULTIPLE = excluded.MULTIPLE,
               MIN_SELECCION = excluded.MIN_SELECCION,
               MAX_SELECCION = excluded.MAX_SELECCION,
               REQUERIDO = excluded.REQUERIDO,
               POSICION = excluded.POSICION`,
            [
              grupoComp.id,
              articulo.id,
              grupoComp.name,
              grupoComp.description ?? null,
              grupoComp.multiple ? 1 : 0,
              grupoComp.minSelection,
              grupoComp.maxSelection,
              grupoComp.required ? 1 : 0,
              iGc,
            ],
          );

          for (const [iComp, complemento] of (grupoComp.complements || []).entries()) {
            vivos.complementos.push(complemento.id);
            await db.runAsync(
              `INSERT INTO COMPLEMENTO
                 (UUID, ID_GRUPO_COMP, NOMBRE, DESCRIPCION, PRECIO,
                  URL_IMAGEN, MENU_DIGITAL, REQUERIDO, TIPO_INVENTARIO,
                  POSICION, ORIGEN)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(UUID) DO UPDATE SET
                 ID_GRUPO_COMP = excluded.ID_GRUPO_COMP,
                 NOMBRE = excluded.NOMBRE,
                 DESCRIPCION = excluded.DESCRIPCION,
                 PRECIO = excluded.PRECIO,
                 URL_IMAGEN = excluded.URL_IMAGEN,
                 MENU_DIGITAL = excluded.MENU_DIGITAL,
                 REQUERIDO = excluded.REQUERIDO,
                 TIPO_INVENTARIO = excluded.TIPO_INVENTARIO,
                 POSICION = excluded.POSICION,
                 ORIGEN = excluded.ORIGEN`,
              [
                complemento.id,
                grupoComp.id,
                complemento.name,
                complemento.description ?? null,
                complemento.price,
                complemento.imageUrl ?? null,
                complemento.flagMenuDigital ? 1 : 0,
                complemento.required ? 1 : 0,
                complemento.inventoryType ?? null,
                iComp,
                complemento.source ?? null,
              ],
            );
          }
        }
      }
    }

    await Database.limpiarMenuObsoleto(db, vivos);
  }

  /**
   * Quita de la tablet lo que el servidor ya no manda. Los artículos y
   * complementos que una cuenta abierta (abiertas o del historial) usan no se borran: solo se
   * desligan de su grupo para que no aparezcan en el menú.
   */
  static async limpiarMenuObsoleto(db, vivos) {
    const fuera = (lista) =>
      lista.length
        ? { sql: `UUID NOT IN (${lista.map(() => "?").join(",")})`, args: lista }
        : { sql: "1 = 1", args: [] };

    const enUso = `
      SELECT ID_ARTICULO FROM COMANDA_ARTICULO WHERE ID_ARTICULO IS NOT NULL`;
    const compEnUso = `
      SELECT ID_COMPLEMENTO FROM COMANDA_COMPLEMENTO WHERE ID_COMPLEMENTO IS NOT NULL`;

    const g = fuera(vivos.grupos);
    await db.runAsync(`DELETE FROM GRUPO_ARTICULOS WHERE ${g.sql}`, g.args);

    const a = fuera(vivos.articulos);
    await db.runAsync(
      `UPDATE ARTICULO SET ID_GRUPO = NULL
        WHERE ${a.sql}
          AND (UUID IN (${enUso}) OR CAST(ID AS TEXT) IN (${enUso}))`,
      a.args,
    );
    await db.runAsync(
      `DELETE FROM ARTICULO
        WHERE ${a.sql}
          AND UUID NOT IN (${enUso})
          AND CAST(ID AS TEXT) NOT IN (${enUso})`,
      a.args,
    );

    const gc = fuera(vivos.gruposComp);
    await db.runAsync(`DELETE FROM GRUPO_COMPLEMENTOS WHERE ${gc.sql}`, gc.args);

    const c = fuera(vivos.complementos);
    await db.runAsync(
      `UPDATE COMPLEMENTO SET ID_GRUPO_COMP = NULL
        WHERE ${c.sql} AND UUID IN (${compEnUso})`,
      c.args,
    );
    await db.runAsync(
      `DELETE FROM COMPLEMENTO
        WHERE ${c.sql} AND UUID NOT IN (${compEnUso})`,
      c.args,
    );
  }

  /**
   * Inserta categorías (expenseGroups) y conceptos (concepts) de gasto.
   * expenseGroup → CATEGORIA_GASTO
   * concept → CONCEPTO_GASTO (ID_CATEGORIA = group.id)
   */
  static async gastosModel(data) {
    const db = await getDb();

    const categorias = Array.isArray(data)
      ? data
      : (data?.expenseGroups ?? data?.data ?? []);

    if (!Array.isArray(categorias) || categorias.length === 0) {
      return;
    }

    let categoriasCount = 0;
    let conceptosCount = 0;

    for (const categoria of categorias) {
      if (!categoria?.id) continue;

      await db.runAsync(
        `INSERT INTO CATEGORIA_GASTO (UUID, NOMBRE, DESCRIPCION, SINCRONIZADO)
         VALUES (?, ?, ?, 1)
         ON CONFLICT(UUID) DO UPDATE SET
           NOMBRE = excluded.NOMBRE,
           DESCRIPCION = excluded.DESCRIPCION,
           SINCRONIZADO = 1`,
        [
          categoria.id,
          categoria.name ?? "",
          categoria.description ?? null,
        ],
      );
      categoriasCount++;

      for (const concepto of categoria.concepts || []) {
        if (!concepto?.id) continue;

        await db.runAsync(
          `INSERT INTO CONCEPTO_GASTO
             (UUID, ID_CATEGORIA, NOMBRE, DESCRIPCION, PRECIO, SINCRONIZADO)
           VALUES (?, ?, ?, ?, ?, 1)
           ON CONFLICT(UUID) DO UPDATE SET
             ID_CATEGORIA = excluded.ID_CATEGORIA,
             NOMBRE = excluded.NOMBRE,
             DESCRIPCION = excluded.DESCRIPCION,
             SINCRONIZADO = 1`,
          [
            concepto.id,
            categoria.id,
            concepto.name ?? "",
            concepto.description ?? null,
            concepto.price ?? concepto.precio ?? 0,
          ],
        );
        conceptosCount++;
      }
    }

  }

  /**
   * Asegura fila de CONFIGURACIONES con NIP del negocio.
   * Recibe contexto explícito de general() para evitar estado global entre llamadas.
   */
  static async configuracionesModel({ idSucursal, nip } = {}) {
    const qrData = idSucursal ?? (await AsyncStorage.getItem("qrCode"));
    const db = await getDb();

    await Database.persistNipConfiguracion(db, {
      idSucursal: qrData,
      nip,
    });

    console.log("✅ Configuraciones sincronizadas correctamente");
  }

  /**
   * Crea la tabla de historial de caja
   * Sin crear tabla - asume que HISTORIAL_CAJA ya existe
   */
  static async historialCajaModel() {
    // La tabla es creada por DatabaseInitializer
  }

  /**
   * Crea tablas relacionadas con comandas
   * Sin crear tablas - asume que COMANDA, COMANDA_ARTICULO, etc. ya existen
   */
  static async comandaTableModel() {
    // Las tablas son creadas por DatabaseInitializer
  }

  /**
   * Inserta datos de clientes
   * Sin crear tabla - asume que CLIENTES ya existe
   */
  static async clientesModel(data) {
    const qrData = await AsyncStorage.getItem("qrCode");
    const db = await getDb();

    if (!data?.data?.length) {
      return;
    }

    let clientesCount = 0;

    for (const cliente of data.data) {
      const activoRaw = cliente.active ?? cliente.activo ?? cliente.isActive;
      const activo =
        activoRaw === false ||
        activoRaw === 0 ||
        activoRaw === "0" ||
        activoRaw === "inactivo"
          ? 0
          : 1;

      await db.runAsync(
        `
            INSERT INTO CLIENTES (
                UUID, NOMBRE, TELEFONO, CORREO, DIRECCION, NOTAS,
                DESCRIPCION, DINNER_KEY, SUCURSAL, SINCRONIZADO, ACTIVO
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
            ON CONFLICT(UUID)
            DO UPDATE SET
                NOMBRE = excluded.NOMBRE,
                TELEFONO = excluded.TELEFONO,
                CORREO = excluded.CORREO,
                DIRECCION = excluded.DIRECCION,
                NOTAS = excluded.NOTAS,
                DESCRIPCION = excluded.DESCRIPCION,
                DINNER_KEY = excluded.DINNER_KEY,
                SUCURSAL = excluded.SUCURSAL,
                SINCRONIZADO = CASE
                  WHEN CLIENTES.SINCRONIZADO = 0 THEN 0
                  ELSE 1
                END,
                -- Lo del servidor manda (también inactivos desde el panel),
                -- salvo un cambio local aún sin subir (inactivar/reactivar).
                ACTIVO = CASE
                  WHEN COALESCE(CLIENTES.SINCRONIZADO, 1) = 0 THEN COALESCE(CLIENTES.ACTIVO, 1)
                  ELSE excluded.ACTIVO
                END
            `,
        [
          cliente.id,
          cliente.fullName || "",
          cliente.phoneNumber || "",
          cliente.email || "",
          cliente.address || "",
          cliente.notes || null,
          cliente.description || "",
          cliente.dinerKey || 0,
          qrData,
          activo,
        ],
      );
      clientesCount++;
    }

    return true;
  }

  /**
   * Inserta datos de inventario
   * Sin crear tablas - asume que MATERIA_PRIMA, UNIDAD_MEDIDA, MATERIA_PRIMA_SUCURSAL ya existen
   */
  static async inventoryModel(data) {
    const db = await getDb();

    if (!data?.data?.length) {
      return true;
    }

    let materiasCount = 0;
    let unidadesCount = 0;
    let sucursalesCount = 0;

    for (const item of data.data) {
      // Insertar materia prima
      await db.runAsync(
        `INSERT OR IGNORE INTO MATERIA_PRIMA (UUID, NOMBRE) VALUES (?, ?)`,
        [item.id, item.name],
      );
      materiasCount++;

      // Insertar por sucursal
      for (const sucursal of item.rawMaterialsBranches ?? []) {
        const unidad = sucursal.measurementUnits;
        if (unidad) {
          await db.runAsync(
            `INSERT OR IGNORE INTO UNIDAD_MEDIDA (UUID, NOMBRE, ABREVIACION) VALUES (?, ?, ?)`,
            [unidad.id, unidad.name, unidad.abbreviation],
          );
          unidadesCount++;
        }

        await db.runAsync(
          `INSERT OR REPLACE INTO MATERIA_PRIMA_SUCURSAL
                        (UUID, ID_MATERIA_PRIMA, ID_UNIDAD_MEDIDA, STOCK_ACTUAL, STOCK_MINIMO, STOCK_MAXIMO)
                     VALUES (?, ?, ?, ?, ?, ?)`,
          [
            sucursal.id,
            item.id,
            unidad?.id ?? null,
            parseFloat(sucursal.stockCurrent) || 0,
            parseFloat(sucursal.stockMin) || 0,
            parseFloat(sucursal.stockMax) || 0,
          ],
        );
        sucursalesCount++;
      }
    }

    return true;
  }
}
