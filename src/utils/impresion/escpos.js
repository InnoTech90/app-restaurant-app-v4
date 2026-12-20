// Arma lo que entiende la impresora térmica (lenguaje ESC/POS).
//
// Normalmente el ticket se manda como IMAGEN: las letras las dibuja Android, así
// que los acentos y la ñ salen bien en cualquier impresora. Cada marca trae su
// propia tabla de letras y muchas ignoran la que se les pide; por eso, mandando
// texto, en algunas salían símbolos raros.
//
// El modo "solo texto" es un respaldo: usa la letra de la impresora, sin acentos.

const ESC = '\x1b';
const GS = '\x1d';

const INICIO = `${ESC}@${ESC}a\x01`; // reiniciar y centrar
const dosBytes = (n) => String.fromCharCode(n & 0xff, n >> 8);
const fin = (puntos) => `${ESC}d\x04${puntos === 576 ? `${GS}VB\x00` : ''}`; // avanzar; 80 mm corta

/** Filas de puntos por bloque: las impresoras baratas tienen poca memoria. */
const ALTO_BLOQUE = 120;

/**
 * @param {string} datos 1 bit por punto, 8 puntos por letra (cadena binaria)
 * @param {{ ancho: number, alto: number }} medidas en puntos
 * @returns {string} cadena binaria lista para btoa()
 */
export const imagenAEscpos = (datos, { ancho, alto }) => {
    const bytesPorFila = Math.ceil(ancho / 8);
    let salida = INICIO;
    for (let y = 0; y < alto; y += ALTO_BLOQUE) {
        const filas = Math.min(ALTO_BLOQUE, alto - y);
        salida += `${GS}v0\x00${dosBytes(bytesPorFila)}${dosBytes(filas)}`;
        salida += datos.slice(y * bytesPorFila, (y + filas) * bytesPorFila);
    }
    return salida + fin(ancho);
};

/** Solo letras que todas las impresoras tienen: á → a, ñ → n, ¿ → nada. */
const sinAcentos = (texto) =>
    texto
        .normalize('NFD')
        .replace(/[\u0300-\u036f¿¡]/g, '')
        .replace(/[^\x20-\x7e]/g, ' ');

/** Respaldo: los mismos renglones con la letra de la impresora. */
export const renglonesATexto = (renglones, formato) => {
    const columnas = Math.floor(formato.puntos / 12);
    const raya = (letra) => `${GS}!\x00${ESC}E\x00${letra.repeat(columnas)}\n`;
    let salida = INICIO;
    for (const r of renglones) {
        if (r.tipo === 'raya') salida += raya(r.fuerte ? '=' : '-');
        else if (r.tipo === 'marco' && r.estilo !== 'simple') salida += raya('=');
        else if (r.tipo === 'texto') {
            const [izquierda, centro, derecha] = [r.izquierda, r.centro, r.derecha].map((t) => sinAcentos(t ?? ''));
            // El doble de ancho solo si ese renglón cabe; si no, solo más alto
            const mitad = Math.floor(columnas / 2);
            const ancha = r.anchoLetra >= 20 && `${izquierda}${centro}${derecha}`.length < mitad;
            const letras = ancha ? mitad : columnas;
            const texto = centro
                ? ' '.repeat(Math.max(0, Math.floor((letras - centro.length) / 2))) + centro
                : izquierda.padEnd(letras - derecha.length) + derecha;
            const tamano = (ancha ? 0x10 : 0) | (r.anchoLetra > 12 ? 1 : 0);
            salida += `${GS}!${String.fromCharCode(tamano)}${ESC}E${r.negrita ? '\x01' : '\x00'}`;
            salida += `${texto.padEnd(letras)}\n`;
        }
    }
    return `${salida}${GS}!\x00${ESC}E\x00${fin(formato.puntos)}`;
};
