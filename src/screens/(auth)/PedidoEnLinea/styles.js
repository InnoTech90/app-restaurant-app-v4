import { StyleSheet } from "react-native";
import {
  isTablet,
  normalize,
  wp,
} from "../../../utils/funcionesMaquetado/responsiveWH";
import { color, font, radius, space } from "../../../utils/theme";

const MARGEN = normalize(12);
const ANCHO_LISTA = wp(100) - MARGEN * 2;
const ANCHO_MIN_TARJETA = normalize(240);

// Según lo que cabe: una tablet de 7" con dos columnas aplastaba el texto.
export const columnas = Math.max(
  1,
  Math.floor((ANCHO_LISTA + space.md) / (ANCHO_MIN_TARJETA + space.md)),
);
const ANCHO_TARJETA = (ANCHO_LISTA - space.md * (columnas - 1)) / columnas;

export const s = StyleSheet.create({
  pantalla: {
    flex: 1,
    backgroundColor: color.background,
  },
  header: {
    width: "100%",
    height: normalize(isTablet ? 56 : 50),
    paddingHorizontal: MARGEN,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    color: color.title,
    fontSize: font.lg,
    fontWeight: font.bold,
  },
  refrescar: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.primarySoft,
  },
  filtrosBarra: {
    backgroundColor: color.surface,
    borderBottomWidth: 1,
    borderBottomColor: color.border,
  },
  filtros: {
    flexGrow: 1,
    gap: space.sm,
    paddingHorizontal: MARGEN,
    paddingVertical: space.md,
  },
  filtro: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexGrow: 1,
    gap: space.xs,
    minHeight: normalize(38),
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: color.background,
    borderWidth: 1,
    borderColor: color.border,
  },
  filtroActivo: {
    backgroundColor: color.primaryDark,
    borderColor: color.primaryDark,
  },
  filtroTexto: {
    color: color.textSecondary,
    fontSize: font.sm,
    fontWeight: font.semibold,
  },
  filtroTextoActivo: {
    color: color.textOnPrimary,
  },
  conteo: {
    minWidth: normalize(20),
    height: normalize(20),
    paddingHorizontal: normalize(5),
    borderRadius: normalize(10),
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.primaryDark,
  },
  conteoActivo: {
    backgroundColor: "rgba(255,255,255,0.28)",
  },
  conteoTexto: {
    color: color.textOnPrimary,
    fontSize: font.xs,
    fontWeight: font.bold,
  },
  lista: {
    flex: 1,
  },
  listContent: {
    flexGrow: 1,
    gap: space.md,
    paddingHorizontal: MARGEN,
    paddingTop: space.md,
    paddingBottom: space.xl,
  },
  fila: {
    gap: space.md,
  },
  celda: {
    width: ANCHO_TARJETA,
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    padding: space.xl,
  },
  emptyIcono: {
    width: normalize(80),
    height: normalize(80),
    borderRadius: normalize(40),
    alignItems: "center",
    justifyContent: "center",
    marginBottom: space.sm,
    backgroundColor: color.primarySoft,
  },
  emptyTitulo: {
    color: color.title,
    fontSize: font.md,
    fontWeight: font.bold,
    textAlign: "center",
  },
  emptyTexto: {
    color: color.textSecondary,
    fontSize: font.sm,
    textAlign: "center",
  },
});
