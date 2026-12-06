import { StyleSheet } from "react-native";
import { CONTENT_MAX_WIDTH, isTablet, normalize } from "../../../../utils/funcionesMaquetado/responsiveWH";
import { gb } from "../../../globalStyles";

import { color as tema } from "../../../../utils/theme";
export const s = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: 'black',
    },
    // ── Header ──────────────────────────────────────────────
    header: {
        width: "100%",
        height: normalize(50),
        paddingHorizontal: normalize(10),
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    headerNombre: {
        fontSize: normalize(20),
        fontWeight: "800",
        color: tema.text,
        letterSpacing: 0.3,
    },
    headerSubtitulo: {
        fontSize: normalize(13),
        color: gb.blue200,
    },
    // ── Scroll ──────────────────────────────────────────────
    scroll: {
        flex: 1,
        backgroundColor: gb.gray50,
    },
    scrollContent: {
        paddingHorizontal: normalize(16),
        paddingTop: normalize(16),
        paddingBottom: normalize(110),
        gap: normalize(14),
        ...(isTablet && { alignSelf: "center", width: CONTENT_MAX_WIDTH }),
    },
    // ── Sección grupo ───────────────────────────────────────
    seccion: {
        backgroundColor: gb.gray50,
        borderRadius: normalize(12),
        padding: normalize(16),
        shadowColor: "#000",
        shadowOpacity: 0.06,
        shadowRadius: normalize(4),
        shadowOffset: { width: 0, height: normalize(2) },
        elevation: 2,
    },
    seccionTitulo: {
        fontSize: normalize(12),
        fontWeight: "700",
        color: gb.gray400,
        textTransform: "uppercase",
        letterSpacing: 0.8,
        marginBottom: normalize(10),
    },
    seccionPendiente: {
        borderWidth: 1.5,
        borderColor: gb.red500,
    },
    grupoHeader: {
        flexDirection: "row",
        alignItems: "center",
        gap: normalize(8),
        marginBottom: normalize(8),
    },
    grupoNombre: {
        fontSize: normalize(15),
        fontWeight: "800",
        color: gb.gray800,
    },
    grupoRegla: {
        fontSize: normalize(12),
        color: gb.gray400,
        marginTop: normalize(2),
    },
    grupoContador: {
        fontSize: normalize(14),
        fontWeight: "800",
        color: gb.gray400,
        minWidth: normalize(40),
        textAlign: "right",
    },
    grupoContadorLleno: {
        color: gb.green600,
    },
    badge: {
        flexDirection: "row",
        alignItems: "center",
        gap: normalize(3),
        paddingHorizontal: normalize(8),
        paddingVertical: normalize(3),
        borderRadius: normalize(10),
    },
    badgeObligatorio: {
        backgroundColor: gb.red500,
    },
    badgeCompleto: {
        backgroundColor: gb.green500,
    },
    badgeTexto: {
        fontSize: normalize(11),
        fontWeight: "800",
        color: "#FFFFFF",
    },
    // ── Fila de complemento ─────────────────────────────────
    complementoRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: normalize(10),
        paddingHorizontal: normalize(4),
        borderBottomWidth: 1,
        borderBottomColor: gb.gray200,
        borderRadius: normalize(8),
    },
    complementoRowUltimo: {
        borderBottomWidth: 0,
    },
    complementoRowSeleccionado: {
        backgroundColor: gb.green50,
    },
    complementoInfo: {
        flex: 1,
        marginRight: normalize(12),
    },
    complementoNombre: {
        fontSize: normalize(14),
        fontWeight: "600",
        color: gb.gray800,
    },
    complementoPrecio: {
        fontSize: normalize(12),
        color: gb.green600,
        fontWeight: "600",
        marginTop: normalize(2),
    },
    inputCantidad: {
        width: normalize(130),
    },
    // ── Cantidad (+ / −) ────────────────────────────────────
    stepper: {
        flexDirection: "row",
        alignItems: "center",
        gap: normalize(6),
    },
    stepperBoton: {
        width: normalize(36),
        height: normalize(36),
        borderRadius: normalize(18),
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: gb.green500,
    },
    stepperBotonBloqueado: {
        opacity: 0.35,
    },
    stepperBotonQuitar: {
        backgroundColor: gb.gray200,
    },
    stepperCantidad: {
        minWidth: normalize(28),
        textAlign: "center",
        fontSize: normalize(16),
        fontWeight: "800",
        color: gb.gray800,
    },
    complementoSubtotal: {
        fontSize: normalize(12),
        color: gb.gray400,
        marginTop: normalize(2),
    },
    footerResumen: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginBottom: normalize(10),
    },
    footerResumenTexto: {
        fontSize: normalize(14),
        color: gb.gray400,
        fontWeight: "600",
    },
    footerResumenMonto: {
        fontSize: normalize(14),
        color: gb.gray800,
        fontWeight: "800",
    },
    // ── Footer fijo ─────────────────────────────────────────
    footer: {

        padding: normalize(16),
        backgroundColor: gb.gray50,
        borderTopWidth: 1,
        borderColor: gb.gray200,
    },
    botonAnadir: {
        borderRadius: normalize(12),
    },
    botonAnadirTexto: {
        fontSize: normalize(16),
        fontWeight: "800",
        color: "#FFFFFF",
        letterSpacing: 0.5,
        paddingVertical: normalize(14),
        textAlign: "center",
    },
});