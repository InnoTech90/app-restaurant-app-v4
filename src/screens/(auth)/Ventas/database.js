import { withDb } from "../../../utils/db";

/**
 * Límites del día LOCAL del dispositivo expresados en UTC con el mismo
 * formato que guarda SQLite ("YYYY-MM-DD HH:MM:SS"), para filtrar en SQL.
 */
const aSqliteUtc = (fecha) => fecha.toISOString().slice(0, 19).replace("T", " ");
const rangoHoyUtc = () => {
  const inicio = new Date();
  inicio.setHours(0, 0, 0, 0);
  const fin = new Date(inicio);
  fin.setDate(fin.getDate() + 1);
  return { inicioUtc: aSqliteUtc(inicio), finUtc: aSqliteUtc(fin) };
};

export default class VentasDatabase {
  /**
   * Trae todas las comandas finalizadas (ESTATUS > 0, ACTIVO = 0).
   * Incluye nombre de mesa y cliente.
   * ESTATUS 1 = Pagado, 2 = Cancelado, 3 = Pendiente
   */
  /**
   * @param {{ periodo?: "hoy"|"anteriores", limite?: number, desde?: number }} opciones
   *   Sin opciones trae todo (compatibilidad). "hoy" = día local del
   *   dispositivo; "anteriores" se pagina (con miles de ventas traer todo a
   *   JS tardaba ~19 s).
   */
  static async getVentas({ periodo, limite, desde = 0 } = {}) {
    const { inicioUtc, finUtc } = rangoHoyUtc();
    let filtroPeriodo = "";
    const params = [];
    if (periodo === "hoy") {
      filtroPeriodo = "AND COALESCE(c.FECHA_CIERRE, c.FECHA) >= ? AND COALESCE(c.FECHA_CIERRE, c.FECHA) < ?";
      params.push(inicioUtc, finUtc);
    } else if (periodo === "anteriores") {
      filtroPeriodo = "AND (COALESCE(c.FECHA_CIERRE, c.FECHA) < ? OR COALESCE(c.FECHA_CIERRE, c.FECHA) >= ? OR COALESCE(c.FECHA_CIERRE, c.FECHA) IS NULL)";
      params.push(inicioUtc, finUtc);
    }
    const paginado =
      Number.isFinite(limite) && limite > 0
        ? `LIMIT ${Math.floor(limite)} OFFSET ${Math.max(0, Math.floor(desde))}`
        : "";

    return withDb("Ventas.getVentas", async (db) => {
      const rows = await db.getAllAsync(
        `SELECT
                c.ID,
                c.FICHA,
                COALESCE(c.FECHA_CIERRE, c.FECHA) AS FECHA,
                c.ESTATUS,
                CASE
                  WHEN c.TOTAL IS NOT NULL AND c.TOTAL > 0 THEN c.TOTAL
                  ELSE COALESCE((
                    SELECT SUM(ca.TOTAL) FROM COMANDA_ARTICULO ca
                    WHERE ca.ID_COMANDA = c.ID
                  ), 0)
                END AS TOTAL,
                CASE
                  WHEN c.SUBTOTAL IS NOT NULL AND c.SUBTOTAL > 0 THEN c.SUBTOTAL
                  ELSE COALESCE((
                    SELECT SUM(COALESCE(ca.SUBTOTAL, ca.TOTAL, 0))
                    FROM COMANDA_ARTICULO ca
                    WHERE ca.ID_COMANDA = c.ID
                  ), 0)
                END AS SUBTOTAL,
                c.DESCUENTO,
                ABS(COALESCE(c.DESCUENTO, 0)) AS DESCUENTO_COMANDA,
                COALESCE((
                  SELECT SUM(ABS(COALESCE(ca.DESCUENTO, 0)))
                  FROM COMANDA_ARTICULO ca
                  WHERE ca.ID_COMANDA = c.ID
                ), 0) AS DESCUENTO_ARTICULOS,
                (
                  SELECT COUNT(*)
                  FROM COMANDA_PAGO_CUENTA_DIVIDIDA cd
                  WHERE cd.ID_COMANDA = c.ID
                ) AS PARTES_CUENTA_DIVIDIDA,
                c.PROPINA,
                c.COSTO_ENVIO,
                c.FORMATO_PAGO,
                c.NOTA,
                c.SINCRONIZADO,
                c.ID_CLIENTE,
                c.ID_MESA,
                c.ORIGEN,
                c.ID_PEDIDO_DIGITAL,
                c.TIPO_ENTREGA,
                m.NOMBRE AS MESA_NOMBRE,
                cl.NOMBRE AS CLIENTE_NOMBRE,
                (SELECT COUNT(*) FROM COMANDA_ARTICULO ca WHERE ca.ID_COMANDA = c.ID) AS NUM_ARTICULOS
            FROM COMANDA c
            LEFT JOIN MESA m ON c.ID_MESA = m.UUID
            LEFT JOIN CLIENTES cl ON c.ID_CLIENTE = cl.ID
            WHERE c.ACTIVO = 0 AND c.ESTATUS > 0
            ${filtroPeriodo}
            ORDER BY c.ID DESC
            ${paginado}`,
        params,
      );
      return rows;
    });
  }

  /**
   * Resumen de las ventas que no son de hoy, calculado en SQL sobre TODO el
   * historial (la lista de Anteriores se pagina y no sirve para sumar).
   * @returns {{ cantidad: number, total: number, efectivo: number }}
   */
  static async resumenVentasAnteriores() {
    const { inicioUtc, finUtc } = rangoHoyUtc();
    return withDb("Ventas.resumenVentasAnteriores", async (db) => {
      const row = await db.getFirstAsync(
        `SELECT
            COUNT(*) AS CANTIDAD,
            COALESCE(SUM(CASE WHEN c.ESTATUS = 1 THEN c.TOTAL END), 0) AS TOTAL,
            COALESCE(SUM(CASE WHEN c.ESTATUS = 1
                              AND LOWER(COALESCE(c.FORMATO_PAGO, '')) LIKE '%efectivo%'
                         THEN c.TOTAL END), 0) AS EFECTIVO
         FROM COMANDA c
         WHERE c.ACTIVO = 0 AND c.ESTATUS > 0
           AND (COALESCE(c.FECHA_CIERRE, c.FECHA) < ? OR COALESCE(c.FECHA_CIERRE, c.FECHA) >= ? OR COALESCE(c.FECHA_CIERRE, c.FECHA) IS NULL)`,
        [inicioUtc, finUtc],
      );
      return {
        cantidad: Number(row?.CANTIDAD) || 0,
        total: Number(row?.TOTAL) || 0,
        efectivo: Number(row?.EFECTIVO) || 0,
      };
    });
  }

  /**
   * Datos completos de una venta específica, con sus artículos y complementos.
   */
  static async getDetalleVenta(idComanda) {
    return withDb("Ventas.getDetalleVenta", async (db) => {
      const comanda = await db.getFirstAsync(
        `SELECT
                    c.*,
                    m.NOMBRE AS MESA_NOMBRE,
                    cl.NOMBRE AS CLIENTE_NOMBRE,
                    cl.DIRECCION AS CLIENTE_DIRECCION,
                    cl.TELEFONO AS CLIENTE_TELEFONO,
                    cl.NOTAS AS CLIENTE_NOTAS,
                    cl.DESCRIPCION AS CLIENTE_DESCRIPCION
                FROM COMANDA c
                LEFT JOIN MESA m ON c.ID_MESA = m.UUID
                LEFT JOIN CLIENTES cl ON c.ID_CLIENTE = cl.ID
                WHERE c.ID = ?`,
        [idComanda],
      );
      if (!comanda) return null;

      const articulos = await db.getAllAsync(
        `SELECT
                    ca.*,
                    a.NOMBRE AS ARTICULO_NOMBRE,
                    a.PRECIO AS ARTICULO_PRECIO
                FROM COMANDA_ARTICULO ca
                LEFT JOIN ARTICULO a ON ca.ID_ARTICULO = a.UUID
                WHERE ca.ID_COMANDA = ?
                ORDER BY ca.ID ASC`,
        [idComanda],
      );

      const articulosConComplementos = await Promise.all(
        articulos.map(async (art) => {
          const complementos = await db.getAllAsync(
            `SELECT cc.*, comp.NOMBRE AS COMP_NOMBRE, comp.PRECIO AS COMP_PRECIO
                         FROM COMANDA_COMPLEMENTO cc
                         LEFT JOIN COMPLEMENTO comp ON cc.ID_COMPLEMENTO = comp.UUID
                         WHERE cc.ID_COMANDA_ARTICULO = ?`,
            [art.ID],
          );
          return { ...art, complementos };
        }),
      );

      const pagos = await db.getAllAsync(
        `SELECT cp.*, mp.NOMBRE AS METODO_NOMBRE
         FROM COMANDA_PAGOS cp
         LEFT JOIN METODO_PAGO mp ON cp.ID_METODO_PAGO = mp.ID
         WHERE cp.ID_COMANDA = ?
         ORDER BY cp.ID ASC`,
        [idComanda],
      );

      const pagoDividido = await db.getAllAsync(
        `SELECT * FROM COMANDA_PAGO_CUENTA_DIVIDIDA
         WHERE ID_COMANDA = ?
         ORDER BY ID ASC`,
        [idComanda],
      );

      const formatosPago = await db.getAllAsync(
        `SELECT * FROM METODO_PAGO WHERE ACTIVO = 1 ORDER BY ID ASC`,
      );

      return {
        comanda,
        articulos: articulosConComplementos,
        pagos: pagos ?? [],
        pagoDividido: pagoDividido ?? [],
        formatosPago: formatosPago ?? [],
      };
    });
  }

  /**
   * Datos consolidados para el corte de ventas (resumen y general).
   * Solo incluye comandas ESTATUS = 1 (pagadas).
   */
  static async getDatosCorte() {
    return withDb("Ventas.getDatosCorte", async (db) => {
      // Info de sucursal
      const sucursal = await db.getFirstAsync(`SELECT * FROM SUCURSAL LIMIT 1`);

      // Ventas por categoría (agrupadas por PUNTO_IMPRESION del artículo)
      const porCategoria = await db.getAllAsync(`
                SELECT
                    COALESCE(a.PUNTO_IMPRESION, '') AS PUNTO_UUID,
                    COALESCE(pi.NOMBRE, 'Sin grupo')  AS PUNTO_NOMBRE,
                    SUM(ca.TOTAL)                      AS TOTAL_VENDIDO
                FROM COMANDA c
                JOIN COMANDA_ARTICULO ca ON ca.ID_COMANDA = c.ID
                LEFT JOIN ARTICULO a ON ca.ID_ARTICULO = a.UUID
                LEFT JOIN PUNTOS_IMPRESION pi ON pi.UUID = a.PUNTO_IMPRESION
                WHERE c.ESTATUS = 1 AND c.ACTIVO = 0
                GROUP BY COALESCE(a.PUNTO_IMPRESION, ''), COALESCE(pi.NOMBRE, 'Sin grupo')
                ORDER BY PUNTO_NOMBRE ASC
            `);

      // Formas de pago
      const formasPago = await db.getAllAsync(`
                SELECT
                    COALESCE(FORMATO_PAGO, 'Sin método') AS METODO,
                    SUM(TOTAL)                            AS TOTAL
                FROM COMANDA
                WHERE ESTATUS = 1 AND ACTIVO = 0
                GROUP BY COALESCE(FORMATO_PAGO, 'Sin método')
                ORDER BY TOTAL DESC
            `);

      // Adicionales y totales generales
      const adicionales = await db.getFirstAsync(`
                SELECT
                    SUM(COALESCE(PROPINA, 0))              AS TOTAL_PROPINAS,
                    SUM(ABS(COALESCE(DESCUENTO, 0)))       AS TOTAL_DESCUENTOS,
                    SUM(COALESCE(COSTO_ENVIO, 0))          AS TOTAL_ENVIO,
                    SUM(COALESCE(TOTAL, 0))                AS TOTAL_GENERAL,
                    COUNT(*)                               AS NUM_VENTAS
                FROM COMANDA
                WHERE ESTATUS = 1 AND ACTIVO = 0
            `);

      // Total en efectivo
      const efectivoRow = await db.getFirstAsync(`
                SELECT SUM(TOTAL) AS TOTAL_EFECTIVO
                FROM COMANDA
                WHERE ESTATUS = 1 AND ACTIVO = 0
                  AND LOWER(COALESCE(FORMATO_PAGO, '')) LIKE '%efectivo%'
            `);

      // Lista individual de tickets (para ticket general)
      const ventas = await db.getAllAsync(`
                SELECT FICHA, FECHA, TOTAL, FORMATO_PAGO
                FROM COMANDA
                WHERE ESTATUS = 1 AND ACTIVO = 0
                ORDER BY FECHA ASC
            `);

      // Apertura de caja: la más reciente con ESTATUS = 1 (abierta)
      const aperturaCaja = await db.getFirstAsync(`
                SELECT MONTO, FECHA, NOMBRE_DISPOCITIVO
                FROM HISTORIAL_CAJA
                WHERE ESTATUS = 1
                ORDER BY FECHA DESC
                LIMIT 1
            `);

      return {
        sucursal,

        porCategoria,
        formasPago,
        adicionales,
        ventas,
        totalEfectivo: efectivoRow?.TOTAL_EFECTIVO ?? 0,
        aperturaCaja: aperturaCaja ?? null,
      };
    });
  }

  /**
   * Datos del dispositivo, negocio y sucursal activos (una sola fila de cada tabla).
   */
  static async getDatosDispositivo() {
    return withDb("Ventas.getDatosDispositivo", async (db) => {
      const negocio = await db.getFirstAsync(
        `SELECT UUID FROM NEGOCIO LIMIT 1`,
      );
      const sucursal = await db.getFirstAsync(
        `SELECT UUID FROM SUCURSAL LIMIT 1`,
      );
      const device = await db.getFirstAsync(`SELECT UUID FROM DEVICE LIMIT 1`);
      return {
        businessId: negocio?.UUID ?? null,
        branchId: sucursal?.UUID ?? null,
        deviceId: device?.UUID ?? null,
      };
    });
  }

  /**
   * Comandas finalizadas (Pagadas = 1 o Canceladas = 2) que aún NO están sincronizadas,
   * con todos sus artículos y complementos.
   */
  /** IDs de las ventas cerradas (pagadas o canceladas) que faltan por subir. */
  static async getIdsVentasPendientes() {
    return withDb("Ventas.getIdsVentasPendientes", async (db) => {
      const filas = await db.getAllAsync(
        `SELECT ID FROM COMANDA
         WHERE ACTIVO = 0
           AND (ESTATUS = 1 OR ESTATUS = 2)
           AND (SINCRONIZADO IS NULL OR SINCRONIZADO = 0)
         ORDER BY ID ASC`,
      );
      return filas.map((f) => f.ID);
    });
  }

  static async getVentasParaSincronizar() {
    return withDb("Ventas.getVentasParaSincronizar", async (db) => {
      const comandas = await db.getAllAsync(
        `SELECT
                    c.*,
                    m.UUID   AS MESA_UUID,
                    cl.UUID  AS DINER_UUID
                FROM COMANDA c
                LEFT JOIN MESA m    ON m.UUID  = c.ID_MESA
                LEFT JOIN CLIENTES cl ON cl.ID = c.ID_CLIENTE
                WHERE c.ACTIVO = 0
                  AND (c.ESTATUS = 1 OR c.ESTATUS = 2)
                  AND (c.SINCRONIZADO IS NULL OR c.SINCRONIZADO = 0)
                ORDER BY c.ID ASC`,
      );

      const result = [];
      for (const comanda of comandas) {
        const articulos = await db.getAllAsync(
          `SELECT
                        ca.ID,
                        ca.ID_ARTICULO,
                        COALESCE(a.UUID, ca.ID_ARTICULO) AS ARTICULO_UUID,
                        ca.CANTIDAD,
                        ca.PRECIO_VENTA,
                        ca.SUBTOTAL,
                        ca.TOTAL,
                        ca.NOTA
                     FROM COMANDA_ARTICULO ca
                     LEFT JOIN ARTICULO a
                       ON a.UUID = ca.ID_ARTICULO
                       OR CAST(a.ID AS TEXT) = CAST(ca.ID_ARTICULO AS TEXT)
                     WHERE ca.ID_COMANDA = ?
                     ORDER BY ca.ID ASC`,
          [comanda.ID],
        );

        const articulosConComplementos = await Promise.all(
          articulos.map(async (art) => {
            const complementos = await db.getAllAsync(
              `SELECT
                                cc.ID_COMPLEMENTO,
                                COALESCE(comp.UUID, cc.ID_COMPLEMENTO) AS COMPLEMENTO_UUID,
                                cc.CANTIDAD,
                                cc.PRECIO_VENTA,
                                cc.SUBTOTAL,
                                cc.TOTAL,
                                cc.NOTA
                             FROM COMANDA_COMPLEMENTO cc
                             LEFT JOIN COMPLEMENTO comp
                               ON comp.UUID = cc.ID_COMPLEMENTO
                               OR CAST(comp.ID AS TEXT) = CAST(cc.ID_COMPLEMENTO AS TEXT)
                             WHERE cc.ID_COMANDA_ARTICULO = ?`,
              [art.ID],
            );
            return { ...art, complementos };
          }),
        );

        const pagos = await db.getAllAsync(
          `SELECT
                        COALESCE(mp.UUID, CAST(cp.ID_METODO_PAGO AS TEXT)) AS ID_METODO_PAGO,
                        cp.CANTIDAD
                     FROM COMANDA_PAGOS cp
                     LEFT JOIN METODO_PAGO mp
                       ON mp.ID = cp.ID_METODO_PAGO
                       OR mp.UUID = CAST(cp.ID_METODO_PAGO AS TEXT)
                     WHERE cp.ID_COMANDA = ?`,
          [comanda.ID],
        );

        result.push({ ...comanda, articulos: articulosConComplementos, pagos });
      }

      return result;
    });
  }

  /**
   * Marca un conjunto de comandas como sincronizadas (SINCRONIZADO = 1).
   */
  static async marcarComoSincronizadas(ids) {
    if (!ids || ids.length === 0) return;
    return withDb("Ventas.marcarComoSincronizadas", async (db) => {
      const placeholders = ids.map(() => "?").join(",");
      await db.runAsync(
        `UPDATE COMANDA SET SINCRONIZADO = 1 WHERE ID IN (${placeholders})`,
        ids,
      );
    });
  }

  /**
   * IDs de todas las ventas del dispositivo que se pueden limpiar: ya
   * sincronizadas y finalizadas (pagadas o canceladas). Las pendientes de
   * pago o de sincronizar nunca entran.
   */
  static async getIdsLimpiables() {
    return withDb("Ventas.getIdsLimpiables", async (db) => {
      const rows = await db.getAllAsync(
        `SELECT ID FROM COMANDA
          WHERE ACTIVO = 0 AND ESTATUS IN (1, 2) AND SINCRONIZADO = 1`,
      );
      return rows.map((r) => r.ID);
    });
  }

  /** Elimina ventas finalizadas y sus registros relacionados. */
  static async eliminarVentas(ids) {
    if (!ids?.length) return;
    return withDb("Ventas.eliminarVentas", async (db) => {
      const placeholders = ids.map(() => "?").join(",");

      await db.runAsync(
        `DELETE FROM COMANDA_COMPLEMENTO
         WHERE ID_COMANDA_ARTICULO IN (
           SELECT ID FROM COMANDA_ARTICULO WHERE ID_COMANDA IN (${placeholders})
         )`,
        ids,
      );
      await db.runAsync(
        `DELETE FROM COMANDA_ARTICULO WHERE ID_COMANDA IN (${placeholders})`,
        ids,
      );
      await db.runAsync(
        `DELETE FROM COMANDA_PAGOS WHERE ID_COMANDA IN (${placeholders})`,
        ids,
      );
      await db.runAsync(
        `DELETE FROM COMANDA_PAGO_CUENTA_DIVIDIDA WHERE ID_COMANDA IN (${placeholders})`,
        ids,
      );
      await db.runAsync(
        `DELETE FROM COMANDA_MOVIMIENTOS WHERE ID_COMANDA IN (${placeholders})`,
        ids,
      );
      await db.runAsync(
        `DELETE FROM COMANDA WHERE ID IN (${placeholders})`,
        ids,
      );
    });
  }

  /** Cuenta ventas que impiden cerrar sesión. */
  static async getBloqueosCierreSesion() {
    return withDb("Ventas.getBloqueosCierreSesion", async (db) => {
      const pendientes = await db.getFirstAsync(
        `SELECT COUNT(*) AS total
         FROM COMANDA
         WHERE ACTIVO = 0 AND ESTATUS = 3`,
      );

      const sinSincronizar = await db.getFirstAsync(
        `SELECT COUNT(*) AS total
         FROM COMANDA
         WHERE ACTIVO = 0
           AND (ESTATUS = 1 OR ESTATUS = 2)
           AND (SINCRONIZADO IS NULL OR SINCRONIZADO = 0)`,
      );

      return {
        pendientes: pendientes?.total ?? 0,
        sinSincronizar: sinSincronizar?.total ?? 0,
      };
    });
  }
}
