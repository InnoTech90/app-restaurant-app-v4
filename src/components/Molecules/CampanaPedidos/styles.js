import { StyleSheet } from "react-native";
import { hp, normalize } from "../../../utils/funcionesMaquetado/responsiveWH";
import { color, font, radius, shadow, space, touch } from "../../../utils/theme";

export const s = StyleSheet.create({
  boton: {
    width: normalize(38),
    height: normalize(38),
    borderRadius: normalize(19),
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.22)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.45)",
  },
  contador: {
    position: "absolute",
    top: -normalize(5),
    right: -normalize(5),
    minWidth: normalize(19),
    height: normalize(19),
    borderRadius: normalize(10),
    paddingHorizontal: normalize(4),
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.danger,
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
  contadorTexto: {
    color: "#FFFFFF",
    fontSize: normalize(10),
    fontWeight: font.bold,
  },
  fondo: {
    flex: 1,
    alignItems: "flex-end",
    paddingHorizontal: space.md,
    paddingBottom: space.xl,
    backgroundColor: color.overlay,
  },
  panel: {
    width: "100%",
    maxWidth: 440,
    borderRadius: radius.lg,
    overflow: "hidden",
    backgroundColor: color.surface,
    ...shadow.raised,
  },
  titulo: {
    padding: space.lg,
    color: color.title,
    fontSize: font.lg,
    fontWeight: font.bold,
  },
  lista: {
    flexGrow: 0,
    maxHeight: hp(50),
  },
  fila: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderTopWidth: 1,
    borderTopColor: color.border,
  },
  filaPresionada: {
    backgroundColor: color.surfaceAlt,
  },
  filaIcono: {
    width: normalize(38),
    height: normalize(38),
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.primarySoft,
  },
  filaInfo: {
    flex: 1,
    minWidth: 0,
  },
  filaDerecha: {
    alignItems: "flex-end",
  },
  filaNombre: {
    color: color.text,
    fontSize: font.sm,
    fontWeight: font.bold,
  },
  filaDetalle: {
    marginTop: 2,
    color: color.textSecondary,
    fontSize: font.xs,
  },
  vacio: {
    alignItems: "center",
    gap: space.sm,
    paddingVertical: space.xl,
    borderTopWidth: 1,
    borderTopColor: color.border,
  },
  vacioTexto: {
    color: color.textSecondary,
    fontSize: font.sm,
  },
  verTodos: {
    minHeight: touch,
    alignItems: "center",
    justifyContent: "center",
    borderTopWidth: 1,
    borderTopColor: color.border,
  },
  verTodosTexto: {
    color: color.title,
    fontSize: font.sm,
    fontWeight: font.bold,
  },
});
