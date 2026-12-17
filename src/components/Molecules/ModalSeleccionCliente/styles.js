import { StyleSheet } from "react-native";
import { gb } from "../../../screens/globalStyles";
import { normalize } from "../../../utils/funcionesMaquetado/responsiveWH";

export const s = StyleSheet.create({
    buscadorWrapper: {
        paddingVertical: normalize(10),
        gap: normalize(8),
    },
    nuevoClienteBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: normalize(6),
        paddingVertical: normalize(8),
        borderRadius: normalize(8),
        backgroundColor: gb.blue50,
        borderWidth: 1,
        borderColor: gb.blue200,
    },
    nuevoClienteTexto: {
        color: gb.blue550,
        fontWeight: "700",
        fontSize: normalize(13),
    },
    formScroll: {
        paddingVertical: normalize(8),
        gap: normalize(8),
        paddingBottom: normalize(24),
    },
    formAcciones: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "flex-end",
        gap: normalize(10),
        marginTop: normalize(12),
    },
    btnSecundario: {
        paddingHorizontal: normalize(14),
        paddingVertical: normalize(10),
    },
    btnSecundarioTexto: {
        color: gb.gray500,
        fontWeight: "600",
        fontSize: normalize(13),
    },
    btnPrimario: {
        borderRadius: normalize(10),
        overflow: "hidden",
    },
    btnPrimarioInner: {
        paddingHorizontal: normalize(16),
        paddingVertical: normalize(10),
    },
    btnPrimarioTexto: {
        color: "white",
        fontWeight: "700",
        fontSize: normalize(13),
    },
    vacio: {
        textAlign: "center",
        marginTop: normalize(40),
        fontSize: normalize(14),
        color: gb.gray400,
    },
    itemContainer: {
        borderBottomWidth: 1,
        borderBottomColor: gb.gray100,
    },
    itemBoton: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: normalize(12),
        gap: normalize(12),
        backgroundColor: "transparent",
        borderRadius: 0,
    },
    avatar: {
        width: normalize(38),
        height: normalize(38),
        borderRadius: normalize(19),
        backgroundColor: gb.blue200,
        alignItems: "center",
        justifyContent: "center",
    },
    avatarTexto: {
        fontSize: normalize(14),
        fontWeight: "700",
        color: gb.blue550,
    },
    nombre: {
        fontSize: normalize(14),
        fontWeight: "600",
        color: gb.gray800,
    },
    telefono: {
        fontSize: normalize(12),
        color: gb.gray400,
        marginTop: normalize(2),
    },
});
