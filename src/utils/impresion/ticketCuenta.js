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

/** Aspecto del ticket que el dueño elige en el panel. El primer valor es el inicial. */
export const OPCIONES_DISENO = [
    {
        id: 'lineSpacing',
        texto: 'Separación entre renglones',
        valores: { normal: 'Normal', compacta: 'Compacta', amplia: 'Amplia', muyAmplia: 'Muy amplia' },
    },
    {
        id: 'sectionSpacing',
        texto: 'Separación entre secciones',
        valores: { normal: 'Normal', compacta: 'Compacta', amplia: 'Amplia', muyAmplia: 'Muy amplia' },
    },
    {
        id: 'textSize',
        texto: 'Tamaño de letra',
        valores: { normal: 'Normal', pequena: 'Pequeña', grande: 'Grande' },
    },
    {
        id: 'fontFamily',
        texto: 'Tipo de letra',
        valores: { moderna: 'Moderna', clasica: 'Clásica (máquina de escribir)' },
    },
    {
        id: 'nameSize',
        texto: 'Nombre del negocio',
        valores: { muyGrande: 'Muy grande', grande: 'Grande', normal: 'Normal' },
    },
    {
        id: 'logoSize',
        texto: 'Tamaño del logo',
        valores: { mediano: 'Mediano', chico: 'Chico', grande: 'Grande' },
    },
    {
        id: 'headerAlign',
        texto: 'Encabezado',
        valores: { centro: 'Centrado', izquierda: 'A la izquierda' },
    },
    {
        id: 'separator',
        texto: 'Líneas separadoras',
        valores: {
            continua: 'Continua',
            doble: 'Doble',
            guiones: 'Guiones',
            puntos: 'Puntos',
            ninguna: 'Sin líneas',
        },
    },
    {
        id: 'totalStyle',
        texto: 'Total',
        valores: { lineas: 'Entre líneas', recuadro: 'En un recuadro', simple: 'Solo letra grande' },
    },
    {
        id: 'itemStyle',
        texto: 'Nombre de los productos',
        valores: { negrita: 'En negrita', normal: 'Normal' },
    },
    {
        id: 'itemSeparator',
        texto: 'Entre productos',
        valores: { espacio: 'Solo espacio', linea: 'Línea de puntos' },
    },
];

/** Completa el diseño con los valores iniciales y descarta los que no existan. */
export const normalizarDiseno = (guardado) =>
    Object.fromEntries(
        OPCIONES_DISENO.map(({ id, valores }) => {
            const nombres = Object.keys(valores);
            return [id, nombres.includes(guardado?.[id]) ? guardado[id] : nombres[0]];
        }),
    );

// Medidas en puntos de cada opción
const ENTRE_RENGLONES = { compacta: 4, normal: 12, amplia: 20, muyAmplia: 30 };
const ENTRE_SECCIONES = { compacta: 8, normal: 18, amplia: 30, muyAmplia: 44 };
const ANCHO_LETRA = { pequena: 10, normal: 12, grande: 14 };
const LOGO = {
    chico: { ancho: 160, alto: 90 },
    mediano: { ancho: 260, alto: 150 },
    grande: { ancho: 370, alto: 230 },
};
const TAMANO_NOMBRE = { muyGrande: 'xl', grande: 'lg', normal: undefined };

/** Cuántas veces más grande es cada `size` que la letra normal. */
export const ESCALAS = { lg: 1.35, xl: 1.75, '2x': 2 };

/**
 * Medidas con las que se arma un ticket.
 * `esCuenta`: solo la cuenta usa el tamaño de letra del panel; la comanda tiene el suyo.
 * `soloTexto`: modo de respaldo, la impresora usa su propia letra.
 */
export const crearFormato = ({ papel = 58, diseno, esCuenta = false, soloTexto = false } = {}) => {
    const d = normalizarDiseno(diseno);
    return {
        puntos: PUNTOS_POR_PAPEL[papel] ?? PUNTOS_POR_PAPEL[58],
        anchoLetra: esCuenta && !soloTexto ? ANCHO_LETRA[d.textSize] : ANCHO_LETRA.normal,
        entreRenglones: ENTRE_RENGLONES[d.lineSpacing],
        entreSecciones: ENTRE_SECCIONES[d.sectionSpacing],
        separador: d.separator,
        letra: d.fontFamily,
        logoMaximo: LOGO[d.logoSize],
        logoIzquierda: d.headerAlign === 'izquierda',
        soloTexto,
    };
};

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
        .replace(/[\u{10000}-\u{10FFFF}]|\uFE0F|\u200D/gu, '') // emojis: no hay letra para ellos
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
 *   sep             → raya del estilo elegido; `fuerte` más gruesa, `ligera` de puntos
 *   space           → aire; `veces` la separación entre secciones
 *   marco           → { lineas, estilo: 'lineas' | 'recuadro' | 'simple' }
 *   logo            → logo de la sucursal
 * Opcionales de texto:
 *   size: 'lg' grande · 'xl' muy grande (si una palabra no cabe, baja sola a 'lg')
 *         '2x' doble, en los renglones que haga falta
 *   bold · indent (sangría en letras) · marca (texto dentro de la sangría, p. ej. la cantidad)
 */
export const construirLineasCuenta = ({
    negocio = {},
    sucursal = {},
    comanda = {},
    logo,
    mesa,
    lugar,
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
    const diseno = normalizarDiseno(opciones?.design);
    const lineas = [];
    const raya = (extra) => lineas.push({ kind: 'sep', ...extra });
    const aire = (veces) => lineas.push({ kind: 'space', veces });
    const centro = (valor, extra) => {
        if (limpiar(valor)) lineas.push({ kind: 'center', text: valor, ...extra });
    };
    const izquierda = (valor, extra) => {
        if (limpiar(valor)) lineas.push({ kind: 'left', text: valor, ...extra });
    };
    const par = (left, right, extra) => lineas.push({ kind: 'pair', left, right, ...extra });
    const monto = (concepto, valor, extra) => par(concepto, dinero(valor), extra);

    // Encabezado
    const encabezado = diseno.headerAlign === 'izquierda' ? izquierda : centro;
    if (ver.showLogo && logo) {
        lineas.push({ kind: 'logo' });
        aire(0.5);
    }
    encabezado(negocio?.nombre, { size: TAMANO_NOMBRE[diseno.nameSize], bold: true });
    aire(0.3);
    if (ver.showBranchName) encabezado(sucursal?.nombre, { bold: true });
    if (ver.showCompanyName) encabezado(negocio?.razonSocial);
    if (ver.showRfc && limpiar(negocio?.rfc)) encabezado(`RFC ${limpiar(negocio.rfc)}`);
    if (ver.showAddress) encabezado(sucursal?.direccion);
    if (ver.showPhone && limpiar(sucursal?.telefono)) encabezado(`Tel. ${limpiar(sucursal.telefono)}`);
    if (ver.showWhatsapp && limpiar(sucursal?.whatsapp)) encabezado(`WhatsApp ${limpiar(sucursal.whatsapp)}`);
    raya({ fuerte: true });

    // Datos de la comanda
    const textoMesa = limpiar(lugar) || `Mesa ${limpiar(mesa) || '-'}`;
    if (ver.showFolio) par(textoMesa, `Folio ${comanda?.folio ?? '-'}`, { size: 'lg', bold: true });
    else izquierda(textoMesa, { size: 'lg', bold: true });
    izquierda(comanda?.fecha);
    raya();

    // Artículos: [{ cantidad, nombre, importe, complementos: [{ cantidad, nombre, importe }] }]
    const sangria = Math.max(2, ...articulos.map((a) => String(a.cantidad).length)) + 1;
    articulos.forEach((articulo, i) => {
        if (i > 0) {
            if (diseno.itemSeparator === 'linea') raya({ ligera: true });
            else aire(0.4);
        }
        monto(articulo.nombre, articulo.importe, {
            marca: String(articulo.cantidad),
            indent: sangria,
            bold: diseno.itemStyle === 'negrita',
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
    lineas.push({
        kind: 'marco',
        estilo: diseno.totalStyle,
        lineas: [{ kind: 'pair', left: 'TOTAL', right: dinero(totales.total), size: 'xl', bold: true }],
    });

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
            raya({ ligera: true });
            izquierda(cliente.nombre, { bold: true });
            datos.forEach((dato) => izquierda(dato));
        }
    }

    if (ver.showNote && limpiar(comanda?.nota)) {
        raya({ ligera: true });
        izquierda(`Nota: ${comanda.nota}`);
    }

    // Despedida: respeta los saltos de línea que escribió el dueño
    raya({ fuerte: true });
    const despedida = limpiar(mensaje) ? String(mensaje) : MENSAJE_DESPEDIDA;
    despedida.split(/\r?\n/).forEach((parte) => centro(parte, { bold: true }));
    if (ver.showWebsite) {
        aire(0.5);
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

const letrasQueCaben = (formato, anchoLetra, margen = 0) =>
    Math.floor((formato.puntos - margen * 2) / anchoLetra);

/** Elige el tamaño real de la letra de una línea: su ancho en puntos. */
const anchoDeLetra = (linea, formato, margen) => {
    const de = (size) => Math.round(formato.anchoLetra * (ESCALAS[size] ?? 1));
    if (linea.size !== 'xl') return de(linea.size);
    const largo =
        linea.kind === 'pair'
            ? limpiar(linea.left).length + 1 + limpiar(linea.right).length
            : Math.max(...limpiar(linea.text).split(' ').map((p) => p.length));
    return de(largo <= letrasQueCaben(formato, de('xl'), margen) ? 'xl' : 'lg');
};

/**
 * Parte las líneas en renglones que caben en el papel, de arriba a abajo:
 *   { tipo: 'texto', izquierda?, centro?, derecha?, anchoLetra, negrita, margen, sigue }
 *       `sigue` = continúa el párrafo anterior (va más pegado)
 *   { tipo: 'raya', fuerte, ligera } · { tipo: 'espacio', veces } · { tipo: 'logo' }
 *   { tipo: 'marco', estilo, abre: true | false }
 */
export const acomodarEnPapel = (lineas, formato = crearFormato(), margen = 0) => {
    const renglones = [];
    for (const linea of lineas) {
        if (linea.kind === 'logo') {
            renglones.push({ tipo: 'logo' });
            continue;
        }
        if (linea.kind === 'sep') {
            renglones.push({ tipo: 'raya', fuerte: !!linea.fuerte, ligera: !!linea.ligera });
            continue;
        }
        if (linea.kind === 'space') {
            renglones.push({ tipo: 'espacio', veces: linea.veces ?? 1 });
            continue;
        }
        if (linea.kind === 'marco') {
            const { estilo } = linea;
            const dentro = estilo === 'recuadro' ? formato.anchoLetra : 0;
            renglones.push(
                { tipo: 'marco', estilo, abre: true },
                ...acomodarEnPapel(linea.lineas, formato, dentro),
                { tipo: 'marco', estilo, abre: false },
            );
            continue;
        }

        const anchoLetra = anchoDeLetra(linea, formato, margen);
        const letras = letrasQueCaben(formato, anchoLetra, margen);
        let sigue = false;
        const agregar = (partes) => {
            renglones.push({ tipo: 'texto', ...partes, anchoLetra, negrita: !!linea.bold, margen, sigue });
            sigue = true;
        };

        if (linea.kind === 'center') {
            partir(linea.text, letras).forEach((centro) => agregar({ centro }));
            continue;
        }

        // La marca solo va en el primer renglón; los demás quedan alineados con el texto.
        const sangria = linea.indent ?? 0;
        const inicio = (i) => (i === 0 ? (linea.marca ?? '') : '').padEnd(sangria);

        if (linea.kind === 'pair') {
            const derecha = limpiar(linea.right);
            const libre = letras - sangria - derecha.length - 1;
            if (libre < Math.min(8, limpiar(linea.left).length)) {
                // No caben juntos: el concepto arriba y el dato abajo a la derecha
                partir(linea.left, letras - sangria).forEach((p, i) => agregar({ izquierda: inicio(i) + p }));
                partir(derecha, letras).forEach((p) => agregar({ derecha: p }));
                continue;
            }
            const partes = partir(linea.left, libre);
            (partes.length ? partes : ['']).forEach((parte, i) =>
                agregar({ izquierda: inicio(i) + parte, derecha: i === 0 ? derecha : undefined }),
            );
        } else {
            partir(linea.text, letras - sangria).forEach((p, i) => agregar({ izquierda: inicio(i) + p }));
        }
    }
    return renglones;
};

// ─────────────────────────────────────────────────────────────────────────────
//  3. Dónde va cada cosa
// ─────────────────────────────────────────────────────────────────────────────

/** Proporciones de la letra respecto a su ancho; las usan Android y el SVG del panel. */
export const PROPORCIONES = {
    tamano: 1 / 0.602, // las monoespaciadas miden 0.6 de ancho por cada 1 de tamaño
    base: 1.56, // de arriba del renglón a la línea donde se apoya la letra
    trazoNormal: 0.02,
    trazoNegrita: 0.11,
};

// Trazos de una raya de lado a lado: [x, y, ancho, alto]
const trazosDeRaya = (estilo, y, grosor, ancho) => {
    const repetir = (largo, hueco) => {
        const trazos = [];
        for (let x = 0; x < ancho; x += largo + hueco) trazos.push([x, y, Math.min(largo, ancho - x), grosor]);
        return trazos;
    };
    if (estilo === 'ninguna') return [];
    if (estilo === 'guiones') return repetir(10, 6);
    if (estilo === 'puntos') return repetir(Math.max(2, grosor), 4);
    if (estilo === 'doble') return [[0, y, ancho, 2], [0, y + grosor + 3, ancho, 2]];
    return [[0, y, ancho, grosor]];
};

/**
 * Convierte los renglones en un dibujo, todo en puntos de impresora:
 *   { ancho, alto, letra,
 *     textos: [{ texto, x, y, anchoLetra, negrita }]   y = borde de arriba del renglón
 *     trazos: [[x, y, ancho, alto]]                    rectángulos negros
 *     logo:   { x, y, ancho, alto } | null }
 * La app lo pinta con Android y el panel con SVG: por eso quedan iguales.
 */
export const dibujarTicket = (renglones, formato, medidasLogo) => {
    const { puntos, entreRenglones, entreSecciones } = formato;
    const textos = [];
    const trazos = [];
    let logo = null;
    let y = 0;
    let despuesDeTexto = false;
    let inicioRecuadro = 0;

    const escribir = (texto, x, { anchoLetra, negrita }) => {
        // Cada grupo de palabras por separado: los espacios repetidos solo son posición
        for (const grupo of texto.matchAll(/\S+(?: \S+)*/g)) {
            textos.push({ texto: grupo[0], x: x + grupo.index * anchoLetra, y, anchoLetra, negrita });
        }
    };
    const raya = (estilo, grosor) => {
        const nuevos = trazosDeRaya(estilo, y, grosor, puntos);
        trazos.push(...nuevos);
        for (const [, arriba, , alto] of nuevos) y = Math.max(y, arriba + alto);
    };

    for (const r of renglones) {
        if (r.tipo === 'texto') {
            if (despuesDeTexto) y += r.sigue ? Math.min(entreRenglones, 6) : entreRenglones;
            if (r.izquierda) escribir(r.izquierda, r.margen, r);
            if (r.derecha) escribir(r.derecha, puntos - r.margen - r.derecha.length * r.anchoLetra, r);
            if (r.centro) escribir(r.centro, Math.round((puntos - r.centro.length * r.anchoLetra) / 2), r);
            y += r.anchoLetra * 2;
            despuesDeTexto = true;
        } else if (r.tipo === 'espacio') {
            y += Math.round(entreSecciones * r.veces);
        } else if (r.tipo === 'raya') {
            const aire = Math.round(entreSecciones * (r.ligera ? 0.5 : 0.8));
            y += aire;
            if (r.ligera) raya('puntos', 2);
            else raya(formato.separador, r.fuerte ? 4 : 2);
            y += aire;
            despuesDeTexto = false;
        } else if (r.tipo === 'marco') {
            const recuadro = r.estilo === 'recuadro';
            const fuera = Math.round(entreSecciones * 0.8);
            const dentro = r.estilo === 'simple' ? 0 : Math.round(entreSecciones * 0.5) + 2;
            y += r.abre ? fuera : dentro;
            if (r.abre) inicioRecuadro = y;
            if (r.estilo !== 'simple') raya('continua', 3);
            if (recuadro && !r.abre) {
                trazos.push([0, inicioRecuadro, 3, y - inicioRecuadro]);
                trazos.push([puntos - 3, inicioRecuadro, 3, y - inicioRecuadro]);
            }
            y += r.abre ? dentro : fuera;
            despuesDeTexto = false;
        } else if (r.tipo === 'logo' && medidasLogo) {
            const { ancho, alto } = medidasLogo;
            logo = { x: formato.logoIzquierda ? 0 : Math.round((puntos - ancho) / 2), y, ancho, alto };
            y += alto;
            despuesDeTexto = false;
        }
    }
    return { ancho: puntos, alto: Math.max(1, Math.ceil(y)), letra: formato.letra, textos, trazos, logo };
};
