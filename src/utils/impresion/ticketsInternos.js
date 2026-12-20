// Tickets para el personal: preparación (cocina/barra), prueba y corte de ventas.
// Usan los mismos tipos de línea que ticketCuenta.js.
import { dinero, limpiar } from './ticketCuenta';

/** Lo que sale al vincular una impresora: a qué punto de impresión pertenece. */
export const construirLineasPrueba = ({ punto, sucursal } = {}) => [
    { kind: 'center', text: 'Punto de impresión' },
    { kind: 'space', puntos: 8 },
    {
        kind: 'center',
        text: (limpiar(punto?.NOMBRE) || 'Sin nombre').toUpperCase(),
        size: 'xl',
        bold: true,
        invert: true,
    },
    { kind: 'space', puntos: 10 },
    ...(limpiar(sucursal) ? [{ kind: 'center', text: sucursal, bold: true }] : []),
    { kind: 'center', text: 'Impresora conectada' },
    { kind: 'sep', estilo: 'puntos' },
    { kind: 'center', text: 'á é í ó ú ñ Ñ ¿ ¡' },
];

// Tamaño de letra elegido en Configuraciones → cómo salen los artículos.
const TAMANO_ARTICULO = { pequena: undefined, mediana: 'lg', grande: '2x' };

/**
 * Comanda para cocina o barra, sin precios. `letra` solo cambia el tamaño de
 * los artículos; todo lo demás sale siempre igual.
 */
export const construirLineasPreparacion = ({
    punto,
    comanda,
    mesa,
    articulos = [],
    letra = 'mediana',
}) => {
    const reimpresion = Number(comanda?.CONT_IMPRESO) || 0;
    const lineas = [
        {
            kind: 'center',
            text: (limpiar(punto?.NOMBRE) || 'Preparación').toUpperCase(),
            size: 'xl',
            bold: true,
            invert: true,
        },
        { kind: 'space', puntos: 10 },
        { kind: 'center', text: `Mesa ${limpiar(mesa?.NOMBRE) || '-'}`, size: 'xl', bold: true },
        {
            kind: 'pair',
            left: limpiar(comanda?.FECHA).slice(0, 16) || '-',
            right: `Ficha ${comanda?.FICHA ?? '-'}`,
        },
        ...(reimpresion > 0 ? [{ kind: 'left', text: `Impresión ${reimpresion + 1}`, bold: true }] : []),
        { kind: 'sep', estilo: 'gruesa' },
    ];

    const sangria = Math.max(2, ...articulos.map((r) => String(r.CANTIDAD ?? 1).length)) + 1;
    // Los detalles van con letra normal: si el artículo es ancho, su sangría ocupa el doble
    const margen = letra === 'grande' ? sangria * 2 : sangria;
    const detalle = { indent: margen + 2 };
    articulos.forEach((renglon, i) => {
        if (i > 0) lineas.push({ kind: 'sep', estilo: 'puntos' });
        lineas.push({
            kind: 'left',
            text: limpiar(renglon.articulo?.NOMBRE ?? renglon.articulo?.NOMBRE_CORTO) || '---',
            marca: String(renglon.CANTIDAD ?? 1),
            indent: sangria,
            size: TAMANO_ARTICULO[letra],
            bold: true,
        });
        for (const comp of renglon.complementos ?? []) {
            const nombreComp = limpiar(
                comp.COMP_NOMBRE ?? comp.complemento?.NOMBRE ?? comp.NOTA ?? comp.NOMBRE,
            );
            if (!nombreComp) continue;
            const cantidad = Number(comp.CANTIDAD) > 1 ? `${Number(comp.CANTIDAD)}x ` : '';
            lineas.push({
                kind: 'left',
                text: `${cantidad}${nombreComp}`,
                marca: `${' '.repeat(margen)}+`,
                ...detalle,
            });
        }
        if (limpiar(renglon.NOTA)) {
            lineas.push({
                kind: 'left',
                text: limpiar(renglon.NOTA).toUpperCase(),
                marca: `${' '.repeat(margen)}*`,
                bold: true,
                ...detalle,
            });
        }
    });

    if (limpiar(comanda?.NOTA)) {
        lineas.push(
            { kind: 'sep' },
            { kind: 'left', text: `NOTA: ${limpiar(comanda.NOTA)}`, bold: true },
        );
    }

    const piezas = articulos.reduce((suma, r) => suma + (Number(r.CANTIDAD) || 1), 0);
    lineas.push(
        { kind: 'sep', estilo: 'gruesa' },
        { kind: 'pair', left: 'Total de artículos', right: String(piezas), bold: true },
    );
    return lineas;
};

/** Corte de ventas. `detallado` agrega la lista de tickets. */
export const construirLineasCorte = (datos, { detallado = false, fecha = '' } = {}) => {
    const { sucursal, porCategoria, formasPago, adicionales, ventas, totalEfectivo, aperturaCaja } = datos;
    const lineas = [];
    const titulo = (text) =>
        lineas.push(
            { kind: 'space', puntos: 14 },
            { kind: 'center', text, bold: true, invert: true },
            { kind: 'space', puntos: 6 },
        );
    const par = (left, right) => lineas.push({ kind: 'pair', left, right });

    lineas.push({
        kind: 'center',
        text: detallado ? 'REPORTE GENERAL' : 'RESUMEN DE VENTAS',
        size: 'lg',
        bold: true,
    });
    if (sucursal?.NOMBRE) lineas.push({ kind: 'center', text: sucursal.NOMBRE, bold: true });
    if (sucursal?.DIRECCION) lineas.push({ kind: 'center', text: sucursal.DIRECCION });
    if (sucursal?.TELEFONO) lineas.push({ kind: 'center', text: `Tel. ${sucursal.TELEFONO}` });
    lineas.push({ kind: 'center', text: fecha });

    titulo('VENTA POR CATEGORÍA');
    let totalCategorias = 0;
    for (const cat of porCategoria ?? []) {
        par(cat.PUNTO_NOMBRE, dinero(cat.TOTAL_VENDIDO));
        totalCategorias += Number(cat.TOTAL_VENDIDO) || 0;
    }
    lineas.push(
        { kind: 'sep', estilo: 'puntos' },
        { kind: 'pair', left: 'TOTAL', right: dinero(totalCategorias), bold: true },
    );

    titulo('VENTAS');
    par('Total ventas', String(adicionales?.NUM_VENTAS ?? 0));
    par('Monto total', dinero(adicionales?.TOTAL_GENERAL));

    titulo('FORMAS DE PAGO');
    for (const fp of formasPago ?? []) par(fp.METODO, dinero(fp.TOTAL));

    const { TOTAL_PROPINAS, TOTAL_DESCUENTOS, TOTAL_ENVIO } = adicionales ?? {};
    if (TOTAL_PROPINAS > 0 || TOTAL_DESCUENTOS > 0 || TOTAL_ENVIO > 0) titulo('ADICIONALES');
    if (TOTAL_PROPINAS > 0) par('Propinas', dinero(TOTAL_PROPINAS));
    if (TOTAL_DESCUENTOS > 0) par('Descuentos', `-${dinero(TOTAL_DESCUENTOS)}`);
    if (TOTAL_ENVIO > 0) par('Costo envío', dinero(TOTAL_ENVIO));

    titulo('CAJA');
    const apertura = Number(aperturaCaja?.MONTO) || 0;
    par('Apertura caja', dinero(apertura));
    par('Total efectivo', dinero(totalEfectivo));
    par('Total en caja', dinero(apertura + (Number(totalEfectivo) || 0)));
    lineas.push(
        { kind: 'sep', estilo: 'gruesa' },
        {
            kind: 'pair',
            left: 'TOTAL GENERAL',
            right: dinero(adicionales?.TOTAL_GENERAL),
            size: 'lg',
            bold: true,
        },
    );

    if (detallado && ventas?.length) {
        titulo('TICKETS');
        for (const v of ventas) {
            const hora = String(v.FECHA ?? '').split(' ')[1]?.slice(0, 5) ?? '-';
            par(`#${v.FICHA} ${hora}${v.FORMATO_PAGO ? ` (${v.FORMATO_PAGO})` : ''}`, dinero(v.TOTAL));
        }
    }
    return lineas;
};
