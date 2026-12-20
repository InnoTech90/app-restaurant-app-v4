// Junta todo lo que define cómo sale un ticket:
//  - del panel (Sucursal → Ticket): datos del negocio, mensaje, qué se muestra y diseño
//  - de esta tablet (Configuraciones → Impresión): letra de la comanda, papel y modo solo texto
import { withDb } from '../db';
import { logoUsable } from '../logoSucursal';
import { crearFormato } from './ticketCuenta';

const letraDesdeNombre = (nombre) => {
    const clave = String(nombre ?? '').toLowerCase();
    if (clave.startsWith('grand')) return 'grande';
    if (clave.startsWith('med')) return 'mediana';
    return 'pequena';
};

const leerJson = (texto) => {
    try {
        return JSON.parse(texto) ?? {};
    } catch {
        return {};
    }
};

export const leerConfiguracionTicket = () =>
    withDb('Impresion.configuracion', async (db) => {
        const negocio = await db.getFirstAsync(`SELECT * FROM NEGOCIO LIMIT 1`);
        const sucursal = await db.getFirstAsync(`SELECT * FROM SUCURSAL LIMIT 1`);
        const config = await db.getFirstAsync(
            `SELECT c.*, f.NOMBRE AS LETRA
             FROM CONFIGURACIONES c
             LEFT JOIN TAMAÑO_FUENTES f ON f.ID = c.ID_TAMAÑO_FUENTE
             LIMIT 1`,
        );
        const papel = Number(config?.PAPEL_MM) === 80 ? 80 : 58;
        const opciones = leerJson(sucursal?.TICKET_OPCIONES);
        const medidas = {
            papel,
            diseno: opciones.design,
            soloTexto: Number(config?.IMPRIMIR_SOLO_TEXTO) === 1,
        };
        return {
            formato: crearFormato(medidas), // comanda, corte y prueba
            formatoCuenta: crearFormato({ ...medidas, esCuenta: true }),
            letraArticulos: letraDesdeNombre(config?.LETRA), // solo en la comanda
            soloProductosNuevos: Number(config?.SOLO_PRODUCTOS_NUEVOS) === 1,
            // Con los nombres que espera construirLineasCuenta()
            contenido: {
                negocio: {
                    nombre: negocio?.NOMBRE_NEGOCIO,
                    razonSocial: negocio?.RAZON_SOCIAL,
                    rfc: negocio?.RFC,
                },
                sucursal: {
                    nombre: sucursal?.NOMBRE,
                    direccion: sucursal?.DIRECCION,
                    telefono: sucursal?.TELEFONO,
                    whatsapp: sucursal?.WHATSAPP,
                },
                logo: logoUsable(sucursal?.LOGO) || logoUsable(negocio?.LOGO),
                mensaje: sucursal?.TICKET_MENSAJE,
                opciones,
            },
        };
    });

export const leerPuntosImpresion = () =>
    withDb('Impresion.puntos', (db) => db.getAllAsync(`SELECT * FROM PUNTOS_IMPRESION`));
