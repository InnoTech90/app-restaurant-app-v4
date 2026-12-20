import { StyleSheet } from "react-native";
import { normalize } from "../../../utils/funcionesMaquetado/responsiveWH";
import {
  card,
  color,
  font,
  radius,
  space,
  touch,
} from "../../../utils/theme";

export const s = StyleSheet.create({
  card: {
    ...card,
    flexGrow: 1,
    borderRadius: radius.lg,
    overflow: "hidden",
  },
  presionado: {
    borderColor: color.primary,
    backgroundColor: color.surfaceAlt,
  },
  franja: {
    height: normalize(4),
  },
  contenido: {
    flexGrow: 1,
    padding: space.md,
    gap: space.md,
  },
  fila: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: space.sm,
  },
  estatus: {
    borderRadius: radius.pill,
    paddingHorizontal: space.sm,
    paddingVertical: space.xs,
  },
  estatusTexto: {
    fontSize: font.xs,
    fontWeight: font.bold,
  },
  tiempo: {
    flexShrink: 1,
    paddingVertical: space.xs,
    color: color.textSecondary,
    fontSize: font.xs,
  },
  cliente: {
    flex: 1,
    color: color.title,
    fontSize: font.md,
    fontWeight: font.bold,
  },
  total: {
    color: color.title,
    fontSize: font.md,
    fontWeight: font.bold,
  },
  dato: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    marginTop: space.xs,
  },
  datoTexto: {
    flex: 1,
    color: color.textSecondary,
    fontSize: font.sm,
  },
  impresa: {
    color: color.success,
    fontWeight: font.semibold,
  },
  articulos: {
    gap: space.xs,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: color.background,
  },
  articulo: {
    flexDirection: "row",
    gap: space.sm,
  },
  cantidad: {
    minWidth: normalize(22),
    color: color.primaryDark,
    fontSize: font.sm,
    fontWeight: font.bold,
  },
  articuloNombre: {
    flex: 1,
    color: color.text,
    fontSize: font.sm,
  },
  mas: {
    color: color.textSecondary,
    fontSize: font.xs,
  },
  // Al fondo: en dos columnas los botones quedan a la misma altura.
  acciones: {
    marginTop: "auto",
    flexDirection: "row",
    gap: space.sm,
  },
  accion: {
    flex: 1,
    minHeight: touch,
    paddingHorizontal: space.xs,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.xs,
    borderRadius: radius.md,
  },
  accionPrincipal: {
    backgroundColor: color.primaryDark,
  },
  accionNormal: {
    backgroundColor: color.primarySoft,
  },
  accionPeligro: {
    backgroundColor: color.dangerSoft,
  },
  accionTexto: {
    flexShrink: 1,
    fontSize: font.sm,
    fontWeight: font.bold,
  },
  atenuado: {
    opacity: 0.65,
  },
});
