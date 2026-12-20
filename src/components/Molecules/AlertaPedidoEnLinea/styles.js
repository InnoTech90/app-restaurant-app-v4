import { StyleSheet } from "react-native";
import { hp, normalize } from "../../../utils/funcionesMaquetado/responsiveWH";
import { color, font, radius, shadow, space, touch } from "../../../utils/theme";

export const s = StyleSheet.create({
  fondo: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: space.lg,
    backgroundColor: "rgba(20, 27, 61, 0.7)",
  },
  tarjeta: {
    width: "100%",
    maxWidth: 520,
    borderRadius: radius.lg,
    overflow: "hidden",
    backgroundColor: color.surface,
    ...shadow.raised,
  },
  encabezado: {
    alignItems: "center",
    padding: space.xl,
    gap: space.sm,
  },
  icono: {
    width: normalize(60),
    height: normalize(60),
    borderRadius: normalize(30),
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  titulo: {
    color: "#FFFFFF",
    fontSize: font.xl,
    fontWeight: font.bold,
    textAlign: "center",
  },
  enEspera: {
    color: "#FFFFFF",
    fontSize: font.sm,
    fontWeight: font.semibold,
  },
  cuerpo: {
    padding: space.lg,
    gap: space.md,
  },
  filaCliente: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space.md,
  },
  cliente: {
    flex: 1,
    color: color.title,
    fontSize: font.lg,
    fontWeight: font.bold,
  },
  total: {
    color: color.title,
    fontSize: font.lg,
    fontWeight: font.bold,
  },
  filaEntrega: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  entrega: {
    flex: 1,
    color: color.textSecondary,
    fontSize: font.sm,
    fontWeight: font.medium,
  },
  articulos: {
    flexGrow: 0,
    maxHeight: hp(26),
    borderRadius: radius.md,
    backgroundColor: color.background,
  },
  articulosContenido: {
    padding: space.md,
    gap: space.sm,
  },
  articulo: {
    flexDirection: "row",
    gap: space.sm,
  },
  cantidad: {
    minWidth: normalize(26),
    color: color.primaryDark,
    fontSize: font.md,
    fontWeight: font.bold,
  },
  articuloNombre: {
    flex: 1,
    color: color.text,
    fontSize: font.md,
  },
  error: {
    color: color.danger,
    fontSize: font.sm,
    textAlign: "center",
  },
  botones: {
    flexDirection: "row",
    gap: space.md,
  },
  boton: {
    flex: 1,
    minHeight: touch,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  botonVer: {
    backgroundColor: color.primarySoft,
  },
  botonVerTexto: {
    color: color.title,
    fontSize: font.md,
    fontWeight: font.bold,
  },
  botonAceptar: {
    backgroundColor: color.success,
  },
  botonAceptarTexto: {
    color: color.textOnPrimary,
    fontSize: font.md,
    fontWeight: font.bold,
  },
  presionado: {
    opacity: 0.8,
  },
});
