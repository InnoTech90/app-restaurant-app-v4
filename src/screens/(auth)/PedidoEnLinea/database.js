import AsyncStorage from "@react-native-async-storage/async-storage";
import { withDb } from "../../../utils/db";
import VentasDatabase from "../Ventas/database";

const aNumero = (valor, fallback = 0) => {
  const n = Number(valor);
  return Number.isFinite(n) ? n : fallback;
};

const insertarArticulo = async (db, idComanda, item) => {
  const cantidad = aNumero(item.quantity, 1);
  const precio = aNumero(item.unitPrice);
  // Mismas cuentas que en mesas: SUBTOTAL sin complementos y TOTAL con ellos.
  const complementos = (item.complements || []).map((c) => {
    const piezas = aNumero(c.quantity, 1) * cantidad;
    const precioComp = aNumero(c.unitPrice);
    return { ...c, piezas, precioComp, total: piezas * precioComp };
  });
  const subtotal = precio * cantidad;
  const total = complementos.reduce((suma, c) => suma + c.total, subtotal);

  const { lastInsertRowId } = await db.runAsync(
    `INSERT INTO COMANDA_ARTICULO (
       ID_COMANDA, ID_ARTICULO, CANTIDAD_CANCELADOS, CANTIDAD,
       PRECIO_VENTA, NOTA, DESCUENTO, SUBTOTAL, TOTAL, IMPRESO
     ) VALUES (?, ?, 0, ?, ?, ?, 0, ?, ?, 0)`,
    [idComanda, item.articleId, cantidad, precio, item.notes || "", subtotal, total],
  );

  for (const c of complementos) {
    await db.runAsync(
      `INSERT INTO COMANDA_COMPLEMENTO (
         ID_COMANDA_ARTICULO, ID_COMPLEMENTO, CANTIDAD_CANCELADOS,
         CANTIDAD, PRECIO_VENTA, NOTA, SUBTOTAL, TOTAL
       ) VALUES (?, ?, 0, ?, ?, ?, ?, ?)`,
      [
        lastInsertRowId,
        c.complementId,
        c.piezas,
        c.precioComp,
        c.complementName || "",
        c.total,
        c.total,
      ],
    );
  }
};

export default class PedidoEnLineaDatabase {
  /**
   * Comanda del pedido; la primera vez la crea abierta con lo que eligió el
   * cliente. `cerrada`: en este dispositivo ya se cobró o se canceló.
   * @returns {{ idComanda: number, cerrada: boolean }}
   */
  static async abrirComanda(order) {
    const idSucursal = await AsyncStorage.getItem("qrCode");
    const deviceKey = await AsyncStorage.getItem("deviceKey");

    return withDb("PedidoEnLinea.abrirComanda", async (db) => {
      const existente = await db.getFirstAsync(
        `SELECT ID, ACTIVO FROM COMANDA WHERE ID_PEDIDO_DIGITAL = ? LIMIT 1`,
        [order.id],
      );
      if (existente) {
        return {
          idComanda: existente.ID,
          cerrada: Number(existente.ACTIVO) === 0,
        };
      }

      let idComanda = null;
      await db.withTransactionAsync(async () => {
        const { FICHA } = await db.getFirstAsync(
          `SELECT COALESCE(MAX(FICHA), 0) + 1 AS FICHA FROM COMANDA`,
        );
        const { lastInsertRowId } = await db.runAsync(
          `INSERT INTO COMANDA (
             ID_SUCURSAL, DEVICE_KEY, FICHA, ESTATUS, ACTIVO, SINCRONIZADO,
             NOTA, ORIGEN, ID_PEDIDO_DIGITAL, TIPO_ENTREGA, PEDIDO_DIGITAL
           ) VALUES (?, ?, ?, 0, 1, 0, ?, 'ONLINE', ?, ?, ?)`,
          [
            idSucursal,
            deviceKey,
            FICHA,
            order.notes || "",
            order.id,
            order.fulfillmentType === "delivery" ? "delivery" : "pickup",
            JSON.stringify(order),
          ],
        );
        idComanda = lastInsertRowId;
        for (const item of order.items || []) {
          await insertarArticulo(db, idComanda, item);
        }
      });
      return { idComanda, cerrada: false };
    });
  }

  /**
   * Pedido rechazado: queda como venta cancelada (igual que cancelar una mesa),
   * con lo que pidió el cliente. Si ya tenía comanda en este dispositivo, la
   * cancela; si ya estaba cerrada (cobrada o cancelada), no la toca.
   * @returns {number|null} ID de la comanda cancelada
   */
  static async registrarRechazado(order, nota) {
    const { idComanda, cerrada } = await PedidoEnLineaDatabase.abrirComanda(order);
    if (cerrada) return null;
    await withDb("PedidoEnLinea.registrarRechazado", async (db) => {
      const totales = await db.getFirstAsync(
        `SELECT
           COALESCE(SUM(COALESCE(SUBTOTAL, TOTAL, 0)), 0) AS SUBTOTAL,
           COALESCE(SUM(COALESCE(TOTAL, 0)), 0) AS TOTAL
         FROM COMANDA_ARTICULO
         WHERE ID_COMANDA = ?`,
        [idComanda],
      );
      await db.runAsync(
        `UPDATE COMANDA SET
           ESTATUS = 2,
           ACTIVO = 0,
           SINCRONIZADO = 0,
           FECHA_CIERRE = CURRENT_TIMESTAMP,
           SUBTOTAL = ?,
           TOTAL = ?,
           NOTA = ?
         WHERE ID = ?`,
        [aNumero(totales?.SUBTOTAL), aNumero(totales?.TOTAL), nota, idComanda],
      );
    });
    return idComanda;
  }

  /** Comandas abiertas de pedidos en línea y las de los pedidos indicados. */
  static async getComandas(idsPedidos = []) {
    return withDb("PedidoEnLinea.getComandas", (db) =>
      db.getAllAsync(
        `SELECT ID, ID_PEDIDO_DIGITAL, ESTATUS, ACTIVO, CONT_IMPRESO
         FROM COMANDA
         WHERE ID_PEDIDO_DIGITAL IS NOT NULL
           AND (ACTIVO = 1
                OR ID_PEDIDO_DIGITAL IN (${idsPedidos.map(() => "?").join(",")}))`,
        idsPedidos,
      ),
    );
  }

  /** Quita la comanda de un pedido que se atendió en otro dispositivo. */
  static async descartarComanda(idComanda) {
    await VentasDatabase.eliminarVentas([idComanda]);
  }
}
