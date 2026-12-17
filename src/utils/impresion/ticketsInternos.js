// Tickets para el personal: preparación (cocina/barra), prueba y corte de ventas.
// Usan los mismos tipos de línea que ticketCuenta.js.
import { dinero, limpiar } from './ticketCuenta';

/** Lo que sale al vincular una impresora: a qué punto de impresión pertenece. */
export const construirLineasPrueba = ({ punto, sucursal } = {}) => [
    { kind: 'center', text: 'Impresora conectada' },
    { kind: 'sep' },
    { kind: 'center', text: 'Punto de impresión:' },
    { kind: 'center', text: (limpiar(punto?.NOMBRE) || 'Sin nombre').toUpperCase(), size: 'lg', bold: true },
    ...(limpiar(sucursal) ? [{ kind: 'center', text: sucursal }] : []),
    { kind: 'sep' },
    { kind: 'center', text: 'Acentos: á é í ó ú ñ Ñ ¿ ¡' },
];

/** Comanda para cocina o barra: sin precios. */
export const construirLineasPreparacion = ({ punto, comanda, mesa, articulos = [] }) => {
    const lineas = [
        { kind: 'center', text: limpiar(punto?.NOMBRE) || 'Preparación', size: 'lg', bold: true },
        { kind: 'sep' },
        {
            kind: 'pair',
            left: `Mesa ${limpiar(mesa?.NOMBRE) || '-'}`,
            right: `Ficha #${comanda?.FICHA ?? '-'}`,
        },
        {
            kind: 'pair',
            left: limpiar(comanda?.FECHA).slice(0, 16) || '-',
            right: `Imp. ${(Number(comanda?.CONT_IMPRESO) || 0) + 1}`,
        },
        { kind: 'sep' },
    ];

    articulos.forEach((renglon, i) => {
        if (i > 0) lineas.push({ kind: 'space' });
        const nombre = limpiar(renglon.articulo?.NOMBRE ?? renglon.articulo?.NOMBRE_CORTO) || '---';
        lineas.push({ kind: 'left', text: `${renglon.CANTIDAD ?? 1} ${nombre}`, bold: true });
        for (const comp of renglon.complementos ?? []) {
            const nombreComp = limpiar(
                comp.COMP_NOMBRE ?? comp.complemento?.NOMBRE ?? comp.NOTA ?? comp.NOMBRE,
            );
            if (!nombreComp) continue;
            const cantidad = Number(comp.CANTIDAD) > 1 ? `${Number(comp.CANTIDAD)}x ` : '';
            lineas.push({ kind: 'left', text: `+ ${cantidad}${nombreComp}`, indent: 3 });
        }
        if (limpiar(renglon.NOTA)) lineas.push({ kind: 'left', text: `Nota: ${renglon.NOTA}`, indent: 3 });
    });

    if (limpiar(comanda?.NOTA)) {
        lineas.push({ kind: 'sep' }, { kind: 'left', text: `Nota: ${comanda.NOTA}`, bold: true });
    }

    const piezas = articulos.reduce((suma, r) => suma + (Number(r.CANTIDAD) || 1), 0);
    lineas.push(
        { kind: 'sep' },
        { kind: 'pair', left: 'Total de artículos', right: String(piezas), size: 'lg' },
    );
    return lineas;
};

/** Corte de ventas. `detallado` agrega la lista de tickets. */
export const construirLineasCorte = (datos, { detallado = false, fecha = '' } = {}) => {
    const { sucursal, porCategoria, formasPago, adicionales, ventas, totalEfectivo, aperturaCaja } = datos;
    const lineas = [];
    const titulo = (text) => lineas.push({ kind: 'center', text, bold: true });
    const par = (left, right) => lineas.push({ kind: 'pair', left, right });
    const raya = () => lineas.push({ kind: 'sep' });

    lineas.push({
        kind: 'center',
        text: detallado ? 'REPORTE GENERAL' : 'RESUMEN DE VENTAS',
        size: 'lg',
        bold: true,
    });
    if (sucursal?.NOMBRE) lineas.push({ kind: 'center', text: sucursal.NOMBRE });
    if (sucursal?.DIRECCION) lineas.push({ kind: 'left', text: `Dir: ${sucursal.DIRECCION}` });
    if (sucursal?.TELEFONO) lineas.push({ kind: 'left', text: `Tel: ${sucursal.TELEFONO}` });
    lineas.push({ kind: 'left', text: `Fecha: ${fecha}` });
    raya();

    titulo('VENTA POR CATEGORÍA');
    let totalCategorias = 0;
    for (const cat of porCategoria ?? []) {
        par(cat.PUNTO_NOMBRE, dinero(cat.TOTAL_VENDIDO));
        totalCategorias += Number(cat.TOTAL_VENDIDO) || 0;
    }
    par('TOTAL', dinero(totalCategorias));
    raya();

    titulo('VENTAS');
    par('Total ventas', String(adicionales?.NUM_VENTAS ?? 0));
    par('Monto total', dinero(adicionales?.TOTAL_GENERAL));
    raya();

    titulo('FORMAS DE PAGO');
    for (const fp of formasPago ?? []) par(fp.METODO, dinero(fp.TOTAL));
    raya();

    titulo('ADICIONALES');
    if (adicionales?.TOTAL_PROPINAS > 0) par('Propinas', dinero(adicionales.TOTAL_PROPINAS));
    if (adicionales?.TOTAL_DESCUENTOS > 0) par('Descuentos', `-${dinero(adicionales.TOTAL_DESCUENTOS)}`);
    if (adicionales?.TOTAL_ENVIO > 0) par('Costo envío', dinero(adicionales.TOTAL_ENVIO));
    raya();

    const apertura = Number(aperturaCaja?.MONTO) || 0;
    par('Apertura caja', dinero(apertura));
    par('Total efectivo', dinero(totalEfectivo));
    par('Total en caja', dinero(apertura + (Number(totalEfectivo) || 0)));
    par('Total general', dinero(adicionales?.TOTAL_GENERAL));

    if (detallado && ventas?.length) {
        raya();
        titulo('TICKETS');
        for (const v of ventas) {
            const hora = String(v.FECHA ?? '').split(' ')[1]?.slice(0, 5) ?? '-';
            par(`#${v.FICHA} ${hora}${v.FORMATO_PAGO ? ` (${v.FORMATO_PAGO})` : ''}`, dinero(v.TOTAL));
        }
    }
    return lineas;
};
