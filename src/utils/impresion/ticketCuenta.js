// Ticket de la cuenta: qué dice y cómo se acomoda en el papel.
//
// ⚠️ ESTE ARCHIVO ESTÁ DUPLICADO A PROPÓSITO y debe ser idéntico en:
//   - app-restaurant-app-v4/src/utils/impresion/ticketCuenta.js   (lo que se imprime)
//   - app-restaurant-user/src/pages/Auth/TicketEdit/ticketCuenta.js (la vista previa)
// Así la vista previa del panel y el papel salen iguales. Si cambias uno, copia el otro.
//
// Solo usa JavaScript puro (sin React ni librerías) para poder correr en ambos lados.

/** Columnas de texto que caben en cada ancho de papel. */
export const COLUMNAS_POR_PAPEL = { 58: 32, 80: 48 };

export const MENSAJE_DESPEDIDA = '¡Gracias por su preferencia!';

/** Datos que el dueño puede mostrar u ocultar desde el panel (Sucursal → Ticket). */
export const OPCIONES_TICKET = [
    { id: 'showBranchName', texto: 'Nombre de la sucursal', inicial: true },
    { id: 'showCompanyName', texto: 'Razón social', inicial: false },
    { id: 'showRfc', texto: 'RFC', inicial: false },
    { id: 'showAddress', texto: 'Dirección', inicial: true },
    { id: 'showPhone', texto: 'Teléfono', inicial: true },
    { id: 'showWhatsapp', texto: 'WhatsApp', inicial: false },
    { id: 'showFolio', texto: 'Folio', inicial: true },
    { id: 'showPaymentMethod', texto: 'Forma de pago', inicial: true },
    { id: 'showCustomer', texto: 'Datos del cliente', inicial: true },
    { id: 'showNote', texto: 'Nota de la comanda', inicial: true },
    { id: 'showItemCount', texto: 'Total de artículos', inicial: true },
    { id: 'showWebsite', texto: 'apprestaurants.com al final', inicial: true },
];

/** Completa con los valores iniciales lo que no esté configurado. */
export const normalizarOpcionesTicket = (guardadas) =>
    Object.fromEntries(
        OPCIONES_TICKET.map(({ id, inicial }) => [
            id,
            typeof guardadas?.[id] === 'boolean' ? guardadas[id] : inicial,
        ]),
    );

export const dinero = (valor) => `$${(Number(valor) || 0).toFixed(2)}`;

export const limpiar = (valor) =>
    String(valor ?? '')
        .normalize('NFC')
        .replace(/[“”]/g, '"')
        .replace(/[‘’]/g, "'")
        .replace(/[–—]/g, '-')
        .replace(/…/g, '...')
        .replace(/\s+/g, ' ')
        .trim();

// ─────────────────────────────────────────────────────────────────────────────
//  1. Qué dice el ticket
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Devuelve las líneas del ticket de la cuenta. Tipos de línea (`kind`):
 *   center | left   → { text }
 *   pair            → { left, right }  (concepto a la izquierda, monto a la derecha)
 *   sep | space     → raya | renglón vacío
 * Opcionales: `size: 'lg'` (letra alta), `bold`, `indent` (sangría en columnas).
 */
export const construirLineasCuenta = ({
    negocio = {},
    sucursal = {},
    comanda = {},
    mesa,
    cliente,
    articulos = [],
    totales = {},
    metodoPago,
    pagoDividido = [],
    formatosPago = [],
    mensaje,
    opciones,
}) => {
    const ver = normalizarOpcionesTicket(opciones);
    const lineas = [];
    const raya = () => {
        if (lineas.length && lineas[lineas.length - 1].kind !== 'sep') lineas.push({ kind: 'sep' });
    };
    const centro = (valor, extra) => {
        if (limpiar(valor)) lineas.push({ kind: 'center', text: valor, ...extra });
    };
    const izquierda = (valor, extra) => {
        if (limpiar(valor)) lineas.push({ kind: 'left', text: valor, ...extra });
    };
    const monto = (concepto, valor, extra) =>
        lineas.push({ kind: 'pair', left: concepto, right: dinero(valor), ...extra });

    // Encabezado
    centro(negocio?.nombre, { size: 'lg', bold: true });
    if (ver.showBranchName) centro(sucursal?.nombre);
    if (ver.showCompanyName) centro(negocio?.razonSocial);
    if (ver.showRfc && limpiar(negocio?.rfc)) centro(`RFC: ${negocio.rfc}`);
    if (ver.showAddress) centro(sucursal?.direccion);
    if (ver.showPhone && limpiar(sucursal?.telefono)) centro(`Tel: ${sucursal.telefono}`);
    if (ver.showWhatsapp && limpiar(sucursal?.whatsapp)) centro(`WhatsApp: ${sucursal.whatsapp}`);
    raya();

    // Datos de la comanda
    const dividida = pagoDividido.length > 0;
    if (ver.showFolio) izquierda(`Folio: #${comanda?.folio ?? '-'}`);
    izquierda(`Mesa: ${limpiar(mesa) || '-'}`);
    if (ver.showPaymentMethod) {
        izquierda(`Forma de pago: ${dividida ? 'Dividido' : limpiar(metodoPago) || '-'}`);
    }
    izquierda(`Fecha: ${limpiar(comanda?.fecha) || '-'}`);
    raya();

    // Artículos: [{ cantidad, nombre, importe, complementos: [{ cantidad, nombre, importe }] }]
    for (const articulo of articulos) {
        monto(`${articulo.cantidad} ${articulo.nombre}`, articulo.importe);
        for (const extra of articulo.complementos ?? []) {
            const nombre = `+ ${extra.cantidad > 1 ? `${extra.cantidad}x ` : ''}${extra.nombre}`;
            if (extra.importe > 0) monto(nombre, extra.importe, { indent: 2 });
            else izquierda(nombre, { indent: 2 });
        }
    }
    raya();

    // Totales (los que están en cero no se imprimen)
    monto('Subtotal', totales.subtotal);
    if (totales.impuestos > 0) monto('Impuestos', totales.impuestos);
    if (totales.descuento > 0) {
        lineas.push({ kind: 'pair', left: 'Descuento', right: `-${dinero(totales.descuento)}` });
    }
    if (totales.propina > 0) monto('Propina', totales.propina);
    if (totales.costoEnvio > 0) monto('Envío', totales.costoEnvio);
    raya();
    monto('TOTAL', totales.total, { size: 'lg', bold: true });
    if (dividida) {
        pagoDividido.forEach((pago, i) => {
            const metodo = formatosPago.find((f) => String(f.ID ?? f.value) === String(pago.FORMA_PAGO));
            monto(`Cliente ${i + 1} (${metodo?.NOMBRE ?? metodo?.label ?? '-'})`, pago.TOTAL);
        });
    } else if (totales.cambio > 0) {
        monto('Recibido', totales.montoRecibido);
        monto('Cambio', totales.cambio);
    }

    if (ver.showItemCount) {
        raya();
        const piezas = articulos.reduce((suma, a) => suma + (Number(a.cantidad) || 0), 0);
        centro(`Total de artículos: ${piezas}`);
    }

    if (ver.showCustomer && cliente) {
        const datos = [cliente.nombre && `Cliente: ${cliente.nombre}`, cliente.direccion, cliente.telefono, cliente.referencia];
        if (datos.some((d) => limpiar(d))) {
            raya();
            datos.forEach((dato) => izquierda(dato));
        }
    }

    if (ver.showNote && limpiar(comanda?.nota)) {
        raya();
        izquierda(`Nota: ${comanda.nota}`);
    }

    // Despedida: respeta los saltos de línea que escribió el dueño
    raya();
    const despedida = limpiar(mensaje) ? String(mensaje) : MENSAJE_DESPEDIDA;
    despedida.split(/\r?\n/).forEach((parte) => centro(parte, { bold: true }));
    if (ver.showWebsite) centro('apprestaurants.com');

    return lineas;
};

// ─────────────────────────────────────────────────────────────────────────────
//  2. Cómo se acomoda en el papel
// ─────────────────────────────────────────────────────────────────────────────

/** Parte un texto en renglones sin cortar palabras (salvo que no quepan). */
export const partir = (valor, ancho) => {
    const renglones = [];
    let actual = '';
    for (let palabra of limpiar(valor).split(' ')) {
        if (actual && actual.length + 1 + palabra.length > ancho) {
            renglones.push(actual);
            actual = '';
        }
        while (palabra.length > ancho) {
            renglones.push(palabra.slice(0, ancho));
            palabra = palabra.slice(ancho);
        }
        actual = actual ? `${actual} ${palabra}` : palabra;
    }
    if (actual) renglones.push(actual);
    return renglones;
};

/**
 * Convierte líneas en renglones de EXACTAMENTE `columnas` caracteres:
 * [{ texto, grande, negrita }]. La impresora y las vistas previas pintan
 * estos renglones tal cual, por eso coinciden.
 */
export const acomodarEnPapel = (lineas, columnas = COLUMNAS_POR_PAPEL[58]) => {
    const renglones = [];
    for (const linea of lineas) {
        const agregar = (texto) =>
            renglones.push({
                texto: texto.padEnd(columnas).slice(0, columnas),
                grande: linea.size === 'lg',
                negrita: !!linea.bold,
            });
        const sangria = ' '.repeat(linea.indent ?? 0);

        if (linea.kind === 'sep') agregar('-'.repeat(columnas));
        else if (linea.kind === 'space') agregar('');
        else if (linea.kind === 'center') {
            for (const parte of partir(linea.text, columnas)) {
                agregar(' '.repeat(Math.floor((columnas - parte.length) / 2)) + parte);
            }
        } else if (linea.kind === 'pair') {
            const derecha = limpiar(linea.right);
            const ancho = columnas - derecha.length - 1 - sangria.length;
            partir(linea.left, ancho).forEach((parte, i) => {
                const izquierda = sangria + parte;
                agregar(i === 0 ? izquierda.padEnd(columnas - derecha.length) + derecha : izquierda);
            });
        } else {
            for (const parte of partir(linea.text, columnas - sangria.length)) agregar(sangria + parte);
        }
    }
    return renglones;
};
