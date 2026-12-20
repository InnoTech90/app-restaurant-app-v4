import { withDb } from '../../../utils/db';

export class Database {

    static async getPuntosImpresion() {
        return withDb("Impresoras.getPuntosImpresion", async (db) => {
            return await db.getAllAsync(
                `SELECT * FROM PUNTOS_IMPRESION ORDER BY NOMBRE ASC`
            );
        });
    }

    /** Garantiza al menos el punto de caja si la BD quedó vacía. */
    static async asegurarPuntoCaja(idSucursal) {
        if (!idSucursal) return;
        return withDb("Impresoras.asegurarPuntoCaja", async (db) => {
            await db.runAsync(
                `INSERT OR IGNORE INTO PUNTOS_IMPRESION (UUID, NOMBRE, ID_SUCURSAL)
                 VALUES (?, ?, ?)`,
                ["PRIMER_PUNTO", "Caja", idSucursal],
            );
        });
    }

    static async getSucursalId() {
        return withDb("Impresoras.getSucursalId", async (db) => {
            const row = await db.getFirstAsync(
                `SELECT UUID FROM SUCURSAL LIMIT 1`,
            );
            return row?.UUID ?? null;
        });
    }


    static async vincularImpresora(id, idImpresora) {
        const mac = String(idImpresora || "")
            .trim()
            .toUpperCase()
            .replace(/-/g, ":");

        return withDb("Impresoras.vincularImpresora", async (db) => {
            await db.runAsync(
                `
                UPDATE PUNTOS_IMPRESION
                SET ID_IMPRESORA = ?
                WHERE ID = ?
                `,
                [mac, id],
            );
        });
    }


    /** Quita una impresora olvidada de todos los puntos que la usaban. */
    static async quitarImpresora(mac) {
        return withDb("Impresoras.quitarImpresora", (db) =>
            db.runAsync(
                `UPDATE PUNTOS_IMPRESION SET ID_IMPRESORA = NULL WHERE UPPER(ID_IMPRESORA) = ?`,
                [String(mac).toUpperCase()],
            ),
        );
    }

    static async desvincularImpresora(id) {
        return withDb("Impresoras.desvincularImpresora", async (db) => {

            await db.runAsync(
                `
                UPDATE PUNTOS_IMPRESION
                SET ID_IMPRESORA = NULL
                WHERE ID = ?
                `,
                [id]
            );

        });
    }
}
