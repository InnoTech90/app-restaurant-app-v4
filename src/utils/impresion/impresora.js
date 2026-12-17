// Comunicación con la impresora Bluetooth: permisos, búsqueda y envío.
// El código nativo está en modules/impresora-bluetooth.
import { PermissionsAndroid, Platform } from 'react-native';
import ImpresoraBluetooth from '../../../modules/impresora-bluetooth';
import { renglonesABytes } from './escpos';
import { LOGO_MAXIMO } from './ticketCuenta';

const MENSAJES = {
    NO_DISPONIBLE: 'La impresión solo funciona en la app instalada en Android (no en Expo Go).',
    SIN_PERMISO: 'Activa el permiso de "Dispositivos cercanos" (Bluetooth) para esta app en Ajustes de Android.',
    BLUETOOTH_APAGADO: 'Enciende el Bluetooth del dispositivo e intenta de nuevo.',
    SIN_BLUETOOTH: 'Este dispositivo no tiene Bluetooth.',
    MAC_INVALIDA: 'La impresora guardada no es válida. Desvincúlala y vuelve a vincularla en Impresoras.',
    SIN_CONEXION:
        'La impresora no respondió. Revisa que esté encendida, cerca, con papel y que otra tablet no la esté usando.',
    ENVIO_INTERRUMPIDO: 'Se perdió la conexión con la impresora mientras imprimía. Intenta de nuevo.',
};

/** Error con un código conocido y un mensaje listo para mostrar al usuario. */
export class ErrorImpresion extends Error {
    constructor(codigo, causa) {
        super(MENSAJES[codigo] ?? 'No se pudo imprimir. Intenta de nuevo.');
        this.codigo = codigo;
        this.causa = causa;
    }
}

const convertirError = (e) => {
    if (e instanceof ErrorImpresion) return e;
    console.warn('[Impresora]', e?.code, e?.message ?? e);
    return new ErrorImpresion(e?.code, e);
};

const pedirPermisos = async ({ paraBuscar = false } = {}) => {
    const P = PermissionsAndroid.PERMISSIONS;
    let permisos = [];
    if (Platform.Version >= 31) permisos = [P.BLUETOOTH_CONNECT, P.BLUETOOTH_SCAN];
    else if (paraBuscar) permisos = [P.ACCESS_FINE_LOCATION]; // Android 11 o menor lo exige para buscar
    if (!permisos.length) return;

    const respuestas = await PermissionsAndroid.requestMultiple(permisos);
    const todos = permisos.every((p) => respuestas[p] === PermissionsAndroid.RESULTS.GRANTED);
    if (!todos) throw new ErrorImpresion('SIN_PERMISO');
};

/** Deja todo listo (permisos y Bluetooth encendido) o lanza ErrorImpresion. */
const preparar = async (opciones) => {
    if (!ImpresoraBluetooth) throw new ErrorImpresion('NO_DISPONIBLE');
    await pedirPermisos(opciones);
    if (!(await ImpresoraBluetooth.encender())) throw new ErrorImpresion('BLUETOOTH_APAGADO');
};

/** Dispositivos emparejados en Ajustes de Android; las impresoras van primero. */
export const listarEmparejadas = async () => {
    try {
        await preparar();
        const lista = await ImpresoraBluetooth.emparejadas();
        return [...lista].sort((a, b) => Number(b.esImpresora) - Number(a.esImpresora));
    } catch (e) {
        throw convertirError(e);
    }
};

/** Busca dispositivos cercanos sin emparejar (tarda unos 12 segundos). */
export const buscarCercanas = async () => {
    try {
        await preparar({ paraBuscar: true });
        return await ImpresoraBluetooth.buscar();
    } catch (e) {
        throw convertirError(e);
    }
};

export const normalizarMac = (mac) => String(mac ?? '').trim().toUpperCase().replace(/-/g, ':');

/**
 * Logo en blanco y negro, listo para imprimir: { ancho, alto, datos, vista }.
 * null si no hay logo o no se puede leer: el ticket sale sin él.
 */
export const prepararLogo = async (ruta) => {
    if (!ruta || !ImpresoraBluetooth?.imagen) return null;
    try {
        const img = await ImpresoraBluetooth.imagen(ruta, LOGO_MAXIMO.ancho, LOGO_MAXIMO.alto);
        if (!img) return null;
        return { ...img, datos: Array.from(atob(img.datos), (c) => c.charCodeAt(0)) };
    } catch (e) {
        console.warn('[Impresora] logo', e?.message ?? e);
        return null;
    }
};

/**
 * Manda uno o varios tickets seguidos a la misma impresora.
 * @param {string} mac
 * @param {Array<Array>} tickets cada uno es la salida de acomodarEnPapel()
 * @param {object} formato salida de crearFormato()
 * @param {{ acentos, logo }} opciones
 */
export const enviarTickets = async (mac, tickets, formato, opciones) => {
    try {
        await preparar();
        const bytes = tickets.flatMap((renglones) => renglonesABytes(renglones, formato, opciones));
        const base64 = btoa(bytes.map((b) => String.fromCharCode(b)).join(''));
        await ImpresoraBluetooth.imprimir(normalizarMac(mac), base64);
    } catch (e) {
        throw convertirError(e);
    }
};
