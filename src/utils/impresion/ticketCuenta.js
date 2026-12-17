// Ticket de la cuenta: qué dice y cómo se acomoda en el papel.
//
// ⚠️ ESTE ARCHIVO ESTÁ DUPLICADO A PROPÓSITO y debe ser idéntico en:
//   - app-restaurant-app-v4/src/utils/impresion/ticketCuenta.js   (lo que se imprime)
//   - app-restaurant-user/src/pages/Auth/TicketEdit/ticketCuenta.js (la vista previa)
// Así la vista previa del panel y el papel salen iguales. Si cambias uno, copia el otro.
//
// Solo usa JavaScript puro (sin React ni librerías) para poder correr en ambos lados.

// Las impresoras térmicas miden en puntos (8 por milímetro).
const PUNTOS_POR_PAPEL = { 58: 384, 80: 576 };

// Tamaño elegido en la tablet → letra de la impresora, en puntos.
const LETRAS = {
    pequena: { fuente: 1, anchoLetra: 9, altoLetra: 17, interlineado: 23, altoMinimo: 1 },
    mediana: { fuente: 0, anchoLetra: 12, altoLetra: 24, interlineado: 31, altoMinimo: 1 },
    grande: { fuente: 0, anchoLetra: 12, altoLetra: 24, interlineado: 31, altoMinimo: 2 },
};

/** Medidas del papel y la letra. `columnas` = letras normales que caben en un renglón. */
export const crearFormato = ({ papel = 58, letra = 'mediana' } = {}) => {
    const puntos = PUNTOS_POR_PAPEL[papel] ?? PUNTOS_POR_PAPEL[58];
    const medidas = LETRAS[letra] ?? LETRAS.mediana;
    return { ...medidas, puntos, columnas: Math.floor(puntos / medidas.anchoLetra) };
};

/** Grosor en puntos de cada raya y el aire que lleva arriba y abajo. */
export const RAYAS = {
    fina: { grosor: 2, aire: 8 },
    gruesa: { grosor: 5, aire: 10 },
    puntos: { grosor: 2, aire: 6 },
};

/** Espacio máximo del logo en puntos. */
export const LOGO_MAXIMO = { ancho: 260, alto: 150 };

export const MENSAJE_DESPEDIDA = '¡Gracias por su preferencia!';

/** Datos que el dueño puede mostrar u ocultar desde el panel (Sucursal → Ticket). */
export const OPCIONES_TICKET = [
    { id: 'showLogo', texto: 'Logo', inicial: true },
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

export const dinero = (valor) =>
    `$${(Number(valor) || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;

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
 *   sep             → raya; `estilo`: 'fina' (normal), 'gruesa' o 'puntos'
 *   space           → aire; `puntos` de alto
 *   logo            → logo de la sucursal
 * Opcionales de texto:
 *   size: 'lg' letra alta · 'xl' alta y ancha (si no cabe, baja sola a 'lg')
 *   bold · invert (letra blanca en franja negra)
 *   indent (sangría en letras) · marca (texto dentro de la sangría, p. ej. la cantidad)
 */
export const construirLineasCuenta = ({
    negocio = {},
    sucursal = {},
    comanda = {},
    logo,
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
    const raya = (estilo = 'fina') => lineas.push({ kind: 'sep', estilo });
    const aire = (puntos) => lineas.push({ kind: 'space', puntos });
    const centro = (valor, extra) => {
        if (limpiar(valor)) lineas.push({ kind: 'center', text: valor, ...extra });
    };
    const izquierda = (valor, extra) => {
        if (limpiar(valor)) lineas.push({ kind: 'left', text: valor, ...extra });
    };
    const par = (left, right, extra) => lineas.push({ kind: 'pair', left, right, ...extra });
    const monto = (concepto, valor, extra) => par(concepto, dinero(valor), extra);

    // Encabezado
    if (ver.showLogo && logo) {
        lineas.push({ kind: 'logo' });
        aire(10);
    }
    centro(negocio?.nombre, { size: 'xl', bold: true });
    aire(6);
    if (ver.showBranchName) centro(sucursal?.nombre, { bold: true });
    if (ver.showCompanyName) centro(negocio?.razonSocial);
    if (ver.showRfc && limpiar(negocio?.rfc)) centro(`RFC ${limpiar(negocio.rfc)}`);
    if (ver.showAddress) centro(sucursal?.direccion);
    if (ver.showPhone && limpiar(sucursal?.telefono)) centro(`Tel. ${limpiar(sucursal.telefono)}`);
    if (ver.showWhatsapp && limpiar(sucursal?.whatsapp)) centro(`WhatsApp ${limpiar(sucursal.whatsapp)}`);
    raya('gruesa');

    // Datos de la comanda
    const textoMesa = `Mesa ${limpiar(mesa) || '-'}`;
    if (ver.showFolio) par(textoMesa, `Folio ${comanda?.folio ?? '-'}`, { size: 'lg', bold: true });
    else izquierda(textoMesa, { size: 'lg', bold: true });
    izquierda(comanda?.fecha);
    raya();

    // Artículos: [{ cantidad, nombre, importe, complementos: [{ cantidad, nombre, importe }] }]
    const sangria = Math.max(2, ...articulos.map((a) => String(a.cantidad).length)) + 1;
    articulos.forEach((articulo, i) => {
        if (i > 0) aire(8);
        monto(articulo.nombre, articulo.importe, {
            marca: String(articulo.cantidad),
            indent: sangria,
            bold: true,
        });
        for (const extra of articulo.complementos ?? []) {
            const nombre = `${extra.cantidad > 1 ? `${extra.cantidad}x ` : ''}${extra.nombre}`;
            const estilo = { marca: `${' '.repeat(sangria)}+`, indent: sangria + 2 };
            if (extra.importe > 0) monto(nombre, extra.importe, estilo);
            else izquierda(nombre, estilo);
        }
    });
    raya();

    // Totales (los que están en cero no se imprimen)
    if (ver.showItemCount) {
        par('Artículos', String(articulos.reduce((suma, a) => suma + (Number(a.cantidad) || 0), 0)));
    }
    monto('Subtotal', totales.subtotal);
    if (totales.impuestos > 0) monto('Impuestos', totales.impuestos);
    if (totales.descuento > 0) par('Descuento', `-${dinero(totales.descuento)}`);
    if (totales.propina > 0) monto('Propina', totales.propina);
    if (totales.costoEnvio > 0) monto('Envío', totales.costoEnvio);
    aire(10);
    monto('TOTAL', totales.total, { size: 'xl', bold: true, invert: true });
    aire(10);

    // Pago
    const dividida = pagoDividido.length > 0;
    if (ver.showPaymentMethod) {
        par('Forma de pago', dividida ? 'Dividido' : limpiar(metodoPago) || '-');
    }
    if (dividida) {
        pagoDividido.forEach((pago, i) => {
            const metodo = formatosPago.find((f) => String(f.ID ?? f.value) === String(pago.FORMA_PAGO));
            monto(`Cliente ${i + 1} (${metodo?.NOMBRE ?? metodo?.label ?? '-'})`, pago.TOTAL);
        });
    } else if (totales.cambio > 0) {
        monto('Recibido', totales.montoRecibido);
        monto('Cambio', totales.cambio, { bold: true });
    }

    if (ver.showCustomer && cliente) {
        const datos = [cliente.direccion, cliente.telefono && `Tel. ${limpiar(cliente.telefono)}`, cliente.referencia];
        if ([cliente.nombre, ...datos].some((d) => limpiar(d))) {
            raya('puntos');
            izquierda(cliente.nombre, { bold: true });
            datos.forEach((dato) => izquierda(dato));
        }
    }

    if (ver.showNote && limpiar(comanda?.nota)) {
        raya('puntos');
        izquierda(`Nota: ${comanda.nota}`);
    }

    // Despedida: respeta los saltos de línea que escribió el dueño
    raya('gruesa');
    const despedida = limpiar(mensaje) ? String(mensaje) : MENSAJE_DESPEDIDA;
    despedida.split(/\r?\n/).forEach((parte) => centro(parte, { bold: true }));
    if (ver.showWebsite) {
        aire(8);
        centro('apprestaurants.com');
    }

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

// Letra ancha solo si el texto cabe bien; si no, se queda solo alta.
const cabeAncha = (linea, columnas) => {
    const mitad = Math.floor(columnas / 2) - (linea.invert ? 2 : 0);
    if (linea.kind === 'pair') {
        return limpiar(linea.left).length + 1 + limpiar(linea.right).length <= mitad;
    }
    const palabras = limpiar(linea.text).split(' ');
    return palabras.every((p) => p.length <= mitad) && partir(linea.text, mitad).length <= 2;
};

/**
 * Convierte líneas en lo que se pinta en el papel, de arriba a abajo:
 *   { tipo: 'texto', texto, ancho: 1|2, alto: 1|2, negrita, invertido }
 *       `texto` mide EXACTAMENTE columnas / ancho letras
 *   { tipo: 'raya', estilo } · { tipo: 'espacio', puntos } · { tipo: 'logo' }
 * La impresora y las vistas previas pintan esta misma lista, por eso coinciden.
 */
export const acomodarEnPapel = (lineas, formato = crearFormato()) => {
    const renglones = [];
    for (const linea of lineas) {
        if (linea.kind === 'logo') {
            renglones.push({ tipo: 'logo' });
            continue;
        }
        if (linea.kind === 'sep') {
            renglones.push({ tipo: 'raya', estilo: linea.estilo ?? 'fina' });
            continue;
        }
        if (linea.kind === 'space') {
            renglones.push({ tipo: 'espacio', puntos: linea.puntos ?? 12 });
            continue;
        }

        const ancho = linea.size === 'xl' && cabeAncha(linea, formato.columnas) ? 2 : 1;
        const alto = Math.max(linea.size ? 2 : 1, formato.altoMinimo);
        const letras = Math.floor(formato.columnas / ancho);
        const margen = linea.invert ? 1 : 0; // aire a los lados dentro de la franja negra
        const util = letras - margen * 2;
        const agregar = (texto) =>
            renglones.push({
                tipo: 'texto',
                texto: (' '.repeat(margen) + texto).padEnd(letras).slice(0, letras),
                ancho,
                alto,
                negrita: !!linea.bold,
                invertido: !!linea.invert,
            });

        if (linea.kind === 'center') {
            for (const parte of partir(linea.text, util)) {
                agregar(' '.repeat(Math.floor((util - parte.length) / 2)) + parte);
            }
            continue;
        }

        // La marca solo va en el primer renglón; los demás quedan alineados con el texto.
        const sangria = linea.indent ?? 0;
        const inicio = (i) => (i === 0 ? (linea.marca ?? '') : '').padEnd(sangria);

        if (linea.kind === 'pair') {
            const derecha = limpiar(linea.right);
            const libre = util - sangria - derecha.length - 1;
            if (libre < Math.min(8, limpiar(linea.left).length)) {
                // No caben juntos: el concepto arriba y el dato abajo a la derecha
                partir(linea.left, util - sangria).forEach((p, i) => agregar(inicio(i) + p));
                partir(derecha, util).forEach((p) => agregar(p.padStart(util)));
                continue;
            }
            const partes = partir(linea.left, libre);
            (partes.length ? partes : ['']).forEach((parte, i) => {
                const izquierda = inicio(i) + parte;
                agregar(i === 0 ? izquierda.padEnd(util - derecha.length) + derecha : izquierda);
            });
        } else {
            partir(linea.text, util - sangria).forEach((p, i) => agregar(inicio(i) + p));
        }
    }
    return renglones;
};

/** Alto en puntos que ocupa un renglón de texto. */
export const altoDeTexto = (renglon, formato) =>
    Math.max(formato.interlineado, formato.altoLetra * renglon.alto);

/**
 * Cómo dibujar un renglón de texto en una vista previa. `escala` = pixeles por
 * punto. Las letras monoespaciadas miden 0.6 de ancho por cada 1 de tamaño.
 */
export const estiloDeTexto = (renglon, formato, escala) => ({
    alto: altoDeTexto(renglon, formato) * escala,
    tamanoLetra: (formato.anchoLetra * renglon.ancho * escala) / 0.602,
    estirar: (renglon.alto / renglon.ancho) * 1.12,
});
