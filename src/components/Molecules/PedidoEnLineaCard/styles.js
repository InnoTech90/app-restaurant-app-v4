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
  franja: {
    height: normalize(5),
  },
  contenido: {
    flexGrow: 1,
    padding: space.md,
    gap: space.md,
  },
  encabezado: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: space.sm,
  },
  icono: {
    width: normalize(42),
    height: normalize(42),
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  encabezadoInfo: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: normalize(110),
  },
  cliente: {
    color: color.title,
    fontSize: font.md,
    fontWeight: font.bold,
  },
  subtitulo: {
    marginTop: 2,
    color: color.textSecondary,
    fontSize: font.xs,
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
  articulos: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: color.background,
  },
  articulo: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space.sm,
  },
  cantidad: {
    minWidth: normalize(24),
    height: normalize(24),
    paddingHorizontal: normalize(5),
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.primaryDark,
  },
  cantidadTexto: {
    color: color.textOnPrimary,
    fontSize: font.xs,
    fontWeight: font.bold,
  },
  articuloInfo: {
    flex: 1,
    minWidth: 0,
  },
  articuloNombre: {
    color: color.text,
    fontSize: font.sm,
    fontWeight: font.semibold,
  },
  complemento: {
    color: color.textSecondary,
    fontSize: font.xs,
  },
  notaArticulo: {
    color: color.textSecondary,
    fontSize: font.xs,
    fontStyle: "italic",
  },
  importe: {
    color: color.text,
    fontSize: font.sm,
  },
  nota: {
    flexDirection: "row",
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: color.warningSoft,
  },
  notaTexto: {
    flex: 1,
    color: color.text,
    fontSize: font.sm,
  },
  datos: {
    gap: space.xs,
  },
  dato: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  datoTexto: {
    flex: 1,
    color: color.textSecondary,
    fontSize: font.sm,
  },
  // Al fondo: en dos columnas los botones quedan a la misma altura.
  pie: {
    marginTop: "auto",
    gap: space.md,
  },
  filaTotal: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
    paddingTop: space.md,
    borderTopWidth: 1,
    borderTopColor: color.border,
  },
  totalEtiqueta: {
    flex: 1,
    color: color.textSecondary,
    fontSize: font.sm,
  },
  total: {
    color: color.title,
    fontSize: font.lg,
    fontWeight: font.bold,
  },
  acciones: {
    flexDirection: "row",
    gap: space.sm,
  },
  accion: {
    flex: 1,
    minHeight: touch,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.xs,
    borderRadius: radius.md,
  },
  accionPrincipal: {
    backgroundColor: color.primaryDark,
  },
  accionPeligro: {
    backgroundColor: color.dangerSoft,
  },
  accionTexto: {
    fontSize: font.sm,
    fontWeight: font.bold,
  },
  atenuado: {
    opacity: 0.65,
  },
});
