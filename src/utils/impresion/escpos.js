// Traduce renglones de texto a bytes ESC/POS, el lenguaje de las impresoras térmicas.
import { RAYAS } from './ticketCuenta';

const ESC = 0x1b;
const GS = 0x1d;
const FS = 0x1c;

// Letras en español dentro de la página de códigos PC850.
const PC850 = {
    á: 0xa0, é: 0x82, í: 0xa1, ó: 0xa2, ú: 0xa3, ü: 0x81, ñ: 0xa4,
    Á: 0xb5, É: 0x90, Í: 0xd6, Ó: 0xe0, Ú: 0xe9, Ü: 0x9a, Ñ: 0xa5,
    '¿': 0xa8, '¡': 0xad, '°': 0xf8, ª: 0xa6, º: 0xa7,
};

const SIN_ACENTO = { '¿': ' ', '¡': ' ', '°': ' ', ª: 'a', º: 'o' };

/** Siempre regresa un byte por letra, para no descuadrar las columnas. */
const byteDeLetra = (letra, acentos) => {
    const codigo = letra.charCodeAt(0);
    if (codigo >= 0x20 && codigo < 0x7f) return codigo;
    if (acentos && PC850[letra]) return PC850[letra];
    const simple = SIN_ACENTO[letra] ?? letra.normalize('NFD')[0];
    const codigoSimple = simple.charCodeAt(0);
    return codigoSimple >= 0x20 && codigoSimple < 0x7f ? codigoSimple : 0x3f; // "?"
};

const dosBytes = (n) => [n & 0xff, n >> 8];

/** Imagen en blanco y negro: `datos` trae 1 bit por punto, 8 puntos por byte. */
const imagen = (puntosAncho, puntosAlto, datos) => [
    GS, 0x76, 0x30, 0, ...dosBytes(Math.ceil(puntosAncho / 8)), ...dosBytes(puntosAlto), ...datos,
];

const avanzar = (puntos) => [ESC, 0x4a, Math.min(255, puntos)];

const raya = (estilo, puntosAncho) => {
    const { grosor, aire } = RAYAS[estilo] ?? RAYAS.fina;
    const trazo = estilo === 'puntos' ? 0xcc : 0xff; // 0xcc = 11001100, punteada
    const datos = new Array((puntosAncho / 8) * grosor).fill(trazo);
    return [...avanzar(aire), ...imagen(puntosAncho, grosor, datos), ...avanzar(aire)];
};

/**
 * @param {Array} renglones salida de acomodarEnPapel()
 * @param {object} formato salida de crearFormato()
 * @param {{ acentos?: boolean, logo?: {ancho, alto, datos: number[]} }} opciones
 * @returns {number[]}
 */
export const renglonesABytes = (renglones, formato, { acentos = true, logo } = {}) => {
    const bytes = [
        ESC, 0x40, // reiniciar impresora
        FS, 0x2e, // salir del modo de caracteres chinos (si no, los acentos salen mal)
        ESC, 0x74, 2, // página de códigos PC850
        ESC, 0x61, 1, // centrar el bloque en el papel
        ESC, 0x4d, 0, // letra normal
        ESC, 0x33, formato.interlineado,
    ];
    for (const renglon of renglones) {
        if (renglon.tipo === 'espacio') {
            bytes.push(...avanzar(renglon.puntos));
        } else if (renglon.tipo === 'raya') {
            bytes.push(...raya(renglon.estilo, formato.puntos));
        } else if (renglon.tipo === 'logo') {
            if (logo) bytes.push(...imagen(logo.ancho, logo.alto, logo.datos));
        } else {
            bytes.push(GS, 0x21, ((renglon.ancho - 1) << 4) | (renglon.alto - 1)); // tamaño
            bytes.push(ESC, 0x45, renglon.negrita ? 1 : 0); // negritas
            bytes.push(GS, 0x42, renglon.invertido ? 1 : 0); // letra blanca en fondo negro
            for (const caracter of renglon.texto) bytes.push(byteDeLetra(caracter, acentos));
            bytes.push(0x0a);
        }
    }
    bytes.push(GS, 0x21, 0, ESC, 0x45, 0, GS, 0x42, 0, ESC, 0x32, ESC, 0x64, 4); // normal y avanzar
    if (formato.puntos === 576) bytes.push(GS, 0x56, 66, 0); // las de 80 mm cortan el papel
    return bytes;
};
