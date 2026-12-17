// Traduce renglones de texto a bytes ESC/POS, el lenguaje de las impresoras térmicas.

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

// Tamaño elegido en Configuraciones → fuente de la impresora y altura extra.
// El ancho nunca cambia: así las columnas siguen alineadas.
const LETRAS = {
    pequena: { fuente: 1, alto: 0 },
    mediana: { fuente: 0, alto: 0 },
    grande: { fuente: 0, alto: 1 },
};

/**
 * @param {Array<{texto, grande, negrita}>} renglones salida de acomodarEnPapel()
 * @param {{ letra?: 'pequena'|'mediana'|'grande', papel?: 58|80, acentos?: boolean }} opciones
 * @returns {number[]}
 */
export const renglonesABytes = (renglones, { letra = 'mediana', papel = 58, acentos = true } = {}) => {
    const { fuente, alto } = LETRAS[letra] ?? LETRAS.mediana;
    const bytes = [
        ESC, 0x40, // reiniciar impresora
        FS, 0x2e, // salir del modo de caracteres chinos (si no, los acentos salen mal)
        ESC, 0x74, 2, // página de códigos PC850
        ESC, 0x61, 1, // centrar el bloque en el papel
        ESC, 0x4d, fuente,
    ];
    for (const { texto, grande, negrita } of renglones) {
        bytes.push(GS, 0x21, alto + (grande ? 1 : 0)); // altura
        bytes.push(ESC, 0x45, negrita ? 1 : 0); // negritas
        for (const caracter of texto) bytes.push(byteDeLetra(caracter, acentos));
        bytes.push(0x0a);
    }
    bytes.push(GS, 0x21, 0, ESC, 0x45, 0, ESC, 0x64, 4); // normal y avanzar 4 líneas
    if (Number(papel) === 80) bytes.push(GS, 0x56, 66, 0); // las de 80 mm cortan el papel
    return bytes;
};
