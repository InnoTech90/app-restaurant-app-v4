// Punto de entrada de la impresión. Las pantallas solo usan estas funciones:
//
//   imprimirPrueba(punto)        al vincular una impresora o pulsar "Prueba"
//   imprimirComanda({...})       cocina/barra, cada artículo en su punto
//   imprimirCuenta({...})        cuenta del cliente, sale en Caja
//   imprimirCorte(datos, {...})  corte de ventas, sale en Caja
//
// Todas hacen lo mismo: 1) armar las líneas, 2) acomodarlas en el papel,
// 3) dibujarlas y mandarlas. Regresan { ok, sinImpresora?, mensaje? } y nunca lanzan error.
import { leerConfiguracionTicket, leerPuntosImpresion } from './configuracionTicket';
import { enviarTickets, normalizarMac } from './impresora';
import { acomodarEnPapel, construirLineasCuenta } from './ticketCuenta';
import {
    construirLineasCorte,
    construirLineasPreparacion,
    construirLineasPrueba,
} from './ticketsInternos';

/** Punto que siempre existe; imprime cuentas y cortes. */
const CAJA = 'PRIMER_PUNTO';

const clave = (uuid) => String(uuid ?? '').trim().toLowerCase();

const fallo = (e) => {
    console.warn('[Impresion]', e?.codigo ?? '', e?.message ?? e);
    return { ok: false, mensaje: e?.codigo ? e.message : 'No se pudo imprimir. Intenta de nuevo.' };
};

const imprimirEnCaja = async (construirLineas, { esCuenta = false } = {}) => {
    try {
        const caja = (await leerPuntosImpresion()).find((p) => p.UUID === CAJA);
        if (!normalizarMac(caja?.ID_IMPRESORA)) {
            return {
                ok: false,
                sinImpresora: true,
                mensaje: 'El punto "Caja" no tiene impresora. Vincúlala en Impresoras.',
            };
        }
        const config = await leerConfiguracionTicket();
        const formato = esCuenta ? config.formatoCuenta : config.formato;
        const renglones = acomodarEnPapel(construirLineas(config), formato);
        await enviarTickets(caja.ID_IMPRESORA, [renglones], formato, config.contenido.logo);
        return { ok: true };
    } catch (e) {
        return fallo(e);
    }
};

export const imprimirPrueba = async (punto) => {
    try {
        const config = await leerConfiguracionTicket();
        const lineas = construirLineasPrueba({ punto, sucursal: config.contenido.sucursal.nombre });
        await enviarTickets(
            punto.ID_IMPRESORA,
            [acomodarEnPapel(lineas, config.formato)],
            config.formato,
        );
        return { ok: true };
    } catch (e) {
        return fallo(e);
    }
};

// ─────────────────────────────────────────────────────────────────────────────
//  Cuenta del cliente
// ─────────────────────────────────────────────────────────────────────────────

/** Renglón de COMANDA_ARTICULO → artículo del ticket, con sus extras aparte. */
export const articuloParaTicket = (renglon) => {
    const extras = (renglon.complementos ?? []).map((c) => {
        const cantidad = Number(c.CANTIDAD) > 0 ? Number(c.CANTIDAD) : 1;
        const precio = Number(c.PRECIO_VENTA ?? c.COMP_PRECIO ?? c.complemento?.PRECIO) || 0;
        return {
            cantidad,
            nombre: c.COMP_NOMBRE ?? c.complemento?.NOMBRE ?? c.NOTA ?? '---',
            importe: Number(c.TOTAL ?? precio * cantidad) || 0,
        };
    });

    // El TOTAL guardado ya incluye los extras. Se separan para que la suma de la
    // columna dé el subtotal; si no cuadran, se deja el total y los extras sin monto.
    const total = Number(renglon.TOTAL) || 0;
    const sumaExtras = extras.reduce((suma, e) => suma + e.importe, 0);
    const base = (Number(renglon.SUBTOTAL) || 0) - (Number(renglon.DESCUENTO) || 0);
    const cuadra = Math.abs(base + sumaExtras - total) < 0.01;

    return {
        cantidad: Number(renglon.CANTIDAD) || 1,
        nombre: renglon.articulo?.NOMBRE ?? renglon.articulo?.NOMBRE_CORTO ?? '---',
        importe: cuadra ? base : total,
        complementos: cuadra ? extras : extras.map((e) => ({ ...e, importe: 0 })),
    };
};

export const imprimirCuenta = ({
    comanda,
    articulos,
    mesa,
    cliente,
    totales,
    metodoPago,
    pagoDividido,
    formatosPago,
}) =>
    imprimirEnCaja(
        ({ contenido }) => construirLineasCuenta({
            ...contenido,
            comanda: { folio: comanda?.FICHA, fecha: comanda?.FECHA, nota: comanda?.NOTA },
            mesa: mesa?.NOMBRE,
            // Los pedidos en línea no tienen mesa: se imprime cómo se entregan.
            lugar: mesa?.PEDIDO_EN_LINEA ? mesa.ENTREGA : undefined,
            cliente: cliente && {
                nombre: cliente.NOMBRE,
                direccion: cliente.DIRECCION,
                telefono: cliente.TELEFONO,
                referencia: cliente.NOTAS ?? cliente.DESCRIPCION,
            },
            articulos: articulos.map(articuloParaTicket),
            totales,
            metodoPago,
            pagoDividido,
            formatosPago,
        }),
        { esCuenta: true },
    );

// ─────────────────────────────────────────────────────────────────────────────
//  Corte de ventas
// ─────────────────────────────────────────────────────────────────────────────

export const imprimirCorte = (datos, { detallado = false } = {}) => {
    const d = new Date();
    const dos = (n) => String(n).padStart(2, '0');
    const fecha = `${dos(d.getDate())}/${dos(d.getMonth() + 1)}/${d.getFullYear()} ${dos(d.getHours())}:${dos(d.getMinutes())}`;
    return imprimirEnCaja(() => construirLineasCorte(datos, { detallado, fecha }));
};

// ─────────────────────────────────────────────────────────────────────────────
//  Comanda de preparación
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Agrupa los artículos por punto de impresión. Los que no tienen punto (o su
 * punto ya no existe) van a Caja.
 */
export const agruparPorPunto = (articulos, puntos) => {
    const porUuid = new Map(puntos.map((p) => [clave(p.UUID), p]));
    const grupos = new Map();
    for (const renglon of articulos) {
        const punto = porUuid.get(clave(renglon.articulo?.PUNTO_IMPRESION)) ?? porUuid.get(clave(CAJA));
        if (!punto) continue;
        if (!grupos.has(punto)) grupos.set(punto, []);
        grupos.get(punto).push(renglon);
    }
    return [...grupos].map(([punto, renglones]) => ({ punto, renglones }));
};

/**
 * Imprime cada artículo en la impresora de su punto.
 * `impresos` trae los ID de los artículos que sí salieron, aunque otro punto falle.
 */
export const imprimirComanda = async ({ comanda, articulos, mesa }) => {
    try {
        const config = await leerConfiguracionTicket();
        const pendientes = config.soloProductosNuevos
            ? articulos.filter((r) => Number(r.IMPRESO) !== 1)
            : articulos;
        if (!pendientes.length) {
            return {
                ok: false,
                impresos: [],
                mensaje: articulos.length
                    ? 'Todos los artículos ya se imprimieron. Agrega productos nuevos para volver a imprimir.'
                    : 'No hay artículos para imprimir.',
            };
        }

        const grupos = agruparPorPunto(pendientes, await leerPuntosImpresion());
        const sinImpresora = grupos.filter((g) => !normalizarMac(g.punto.ID_IMPRESORA));
        const conImpresora = grupos.filter((g) => normalizarMac(g.punto.ID_IMPRESORA));
        if (!conImpresora.length) {
            return {
                ok: false,
                impresos: [],
                sinImpresora: true,
                mensaje: 'Vincula una impresora en Impresoras.',
            };
        }

        // Puntos que comparten impresora salen en una sola conexión.
        const porImpresora = new Map();
        for (const grupo of conImpresora) {
            const mac = normalizarMac(grupo.punto.ID_IMPRESORA);
            porImpresora.set(mac, [...(porImpresora.get(mac) ?? []), grupo]);
        }

        const impresos = [];
        const avisos = [];
        for (const [mac, gruposMac] of porImpresora) {
            const tickets = gruposMac.map(({ punto, renglones }) =>
                acomodarEnPapel(
                    construirLineasPreparacion({
                        punto,
                        comanda,
                        mesa,
                        articulos: renglones,
                        letra: config.letraArticulos,
                    }),
                    config.formato,
                ),
            );
            try {
                await enviarTickets(mac, tickets, config.formato);
                gruposMac.forEach((g) => impresos.push(...g.renglones.map((r) => r.ID)));
            } catch (e) {
                avisos.push(`${gruposMac.map((g) => g.punto.NOMBRE).join(', ')}: ${e.message}`);
            }
        }
        if (sinImpresora.length) {
            avisos.push(`Sin impresora vinculada: ${sinImpresora.map((g) => g.punto.NOMBRE).join(', ')}.`);
        }
        return {
            ok: impresos.length > 0,
            impresos,
            mensaje: avisos.length ? avisos.join('\n\n') : undefined,
        };
    } catch (e) {
        return { ...fallo(e), impresos: [] };
    }
};
