import { withDb } from "../../../../utils/db";
import {
  conNombresDelPedido,
  pedidoDeComanda,
} from "../../../../utils/digitalOrders/comandaPedido";

export default class Database {
  // estatus
  // 0: abierta
  // 1: pagada
  // 2: cancelada
  // 3: pendiente de pago
  // 4: comanda impresa (cuenta impresa, pendiente de confirmar pago)

  static async getArticulosComanda(idComanda) {
    return withDb("Ticket.getArticulosComanda", async (db) => {
      const renglones = await db.getAllAsync(
        `SELECT ca.* FROM COMANDA_ARTICULO ca WHERE ca.ID_COMANDA = ? ORDER BY ca.ID ASC`,
        [idComanda],
      );
      const articulos = await Promise.all(
        renglones.map(async (renglon) => {
          const idArticulo = String(renglon.ID_ARTICULO ?? "").trim();
          let articulo = null;
          if (idArticulo) {
            articulo = await db.getFirstAsync(
              `SELECT * FROM ARTICULO
               WHERE UUID = ?
                  OR CAST(ID AS TEXT) = ?
               LIMIT 1`,
              [idArticulo, idArticulo],
            );
          }
          const compRows = await db.getAllAsync(
            `SELECT cc.*,
                    COALESCE(c.NOMBRE, gc.NOMBRE, cc.NOTA) as COMP_NOMBRE,
                    COALESCE(c.PRECIO, cc.PRECIO_VENTA, 0) as COMP_PRECIO
             FROM COMANDA_COMPLEMENTO cc
             LEFT JOIN COMPLEMENTO c ON cc.ID_COMPLEMENTO = c.UUID
             LEFT JOIN GRUPO_COMPLEMENTOS gc ON cc.ID_COMPLEMENTO = gc.UUID
             WHERE cc.ID_COMANDA_ARTICULO = ?`,
            [renglon.ID],
          );
          const complementos = compRows.map((cr) => ({
            ...cr,
            complemento: {
              UUID: cr.ID_COMPLEMENTO,
              NOMBRE: cr.COMP_NOMBRE,
              PRECIO: cr.COMP_PRECIO,
            },
          }));
          return {
            ...renglon,
            articulo: articulo ?? null,
            complementos,
          };
        }),
      );
      const comanda = await db.getFirstAsync(
        `SELECT PEDIDO_DIGITAL FROM COMANDA WHERE ID = ?`,
        [idComanda],
      );
      return conNombresDelPedido(articulos, pedidoDeComanda(comanda));
    });
  }

  static async getMesa(uuid) {
    return withDb("Ticket.getMesa", async (db) => {
      return await db.getFirstAsync(`SELECT * FROM MESA WHERE UUID = ?`, [
        uuid,
      ]);
    });
  }

  static async getComanda(idComanda) {
    return withDb("Ticket.getComanda", async (db) => {
      return await db.getFirstAsync(`SELECT * FROM COMANDA WHERE ID = ?`, [
        idComanda,
      ]);
    });
  }

  static async getCliente(id) {
    return withDb("Ticket.getCliente", async (db) => {
      return await db.getFirstAsync(`SELECT * FROM CLIENTES WHERE ID = ?`, [
        id,
      ]);
    });
  }

  static async cancelarComanda(idComanda) {
    return withDb("Ticket.cancelarComanda", async (db) => {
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
           FECHA_CIERRE = CURRENT_TIMESTAMP,
           SUBTOTAL = CASE
             WHEN SUBTOTAL IS NULL OR SUBTOTAL = 0 THEN ? ELSE SUBTOTAL END,
           TOTAL = CASE
             WHEN TOTAL IS NULL OR TOTAL = 0 THEN ? ELSE TOTAL END
         WHERE ID = ?`,
        [totales?.SUBTOTAL ?? 0, totales?.TOTAL ?? 0, idComanda],
      );
      await db.runAsync(
        `UPDATE MESA
         SET ESTATUS = 0, ID_COMANDA = NULL
         WHERE ID_COMANDA = ?
            OR UUID = (SELECT ID_MESA FROM COMANDA WHERE ID = ?)`,
        [idComanda, idComanda],
      );
    });
  }

  static async actualizarCantidadArticulo(
    idRenglon,
    cantidad,
    precioVenta,
    { subtotal, total, descuento } = {},
  ) {
    const sub = subtotal ?? cantidad * precioVenta;
    const tot = total ?? sub;
    const desc = descuento ?? 0;
    return withDb("Ticket.actualizarCantidadArticulo", async (db) => {
      await db.runAsync(
        `UPDATE COMANDA_ARTICULO SET CANTIDAD = ?, SUBTOTAL = ?, TOTAL = ?, DESCUENTO = ? WHERE ID = ?`,
        [cantidad, sub, tot, desc, idRenglon],
      );
    });
  }

  static async eliminarArticulo(idRenglon) {
    return withDb("Ticket.eliminarArticulo", async (db) => {
      await db.runAsync(
        `DELETE FROM COMANDA_COMPLEMENTO WHERE ID_COMANDA_ARTICULO = ?`,
        [idRenglon],
      );
      await db.runAsync(`DELETE FROM COMANDA_ARTICULO WHERE ID = ?`, [
        idRenglon,
      ]);
    });
  }

  static async imprimirTicket(idComanda) {
    return withDb("Ticket.imprimirTicket", async (db) => {
      await db.runAsync(
        `UPDATE COMANDA SET CONT_IMPRESO = COALESCE(CONT_IMPRESO, 0) + 1 WHERE ID = ?`,
        [idComanda],
      );
    });
  }

  static async actualizarNota(idComanda, nota) {
    return withDb("Ticket.actualizarNota", async (db) => {
      await db.runAsync(`UPDATE COMANDA SET NOTA = ? WHERE ID = ?`, [
        nota,
        idComanda,
      ]);
    });
  }

  static async registrarMovimiento(idComanda, idArticulo, tipoNombre) {
    return withDb("Ticket.registrarMovimiento", async (db) => {
      const tipo = await db.getFirstAsync(
        `SELECT ID FROM COMANDA_MOVIMIENTO_TIPO WHERE TIPO = ? AND ACTIVO = 1`,
        [tipoNombre],
      );
      if (!tipo) return;
      await db.runAsync(
        `INSERT INTO COMANDA_MOVIMIENTOS (ID_COMANDA, ID_ARTICULO, ID_TIPO) VALUES (?, ?, ?)`,
        [idComanda, idArticulo ?? null, tipo.ID],
      );
    });
  }

  static async getConfiguraciones() {
    return withDb("Ticket.getConfiguraciones", async (db) => {
      return await db.getFirstAsync(`SELECT * FROM CONFIGURACIONES LIMIT 1`);
    });
  }

  static async marcarArticulosImpresos(ids) {
    if (!ids?.length) return;
    return withDb("Ticket.marcarArticulosImpresos", async (db) => {
      const placeholders = ids.map(() => "?").join(",");
      await db.runAsync(
        `UPDATE COMANDA_ARTICULO SET IMPRESO = 1 WHERE ID IN (${placeholders})`,
        ids,
      );
    });
  }
}
