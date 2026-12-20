import { Ionicons } from "@expo/vector-icons";
import { memo } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import {
  dinero,
  haceCuanto,
  iconoEntrega,
  textoArticulos,
  textoEntrega,
} from "../../../utils/digitalOrders/formato";
import { normalize } from "../../../utils/funcionesMaquetado/responsiveWH";
import { color } from "../../../utils/theme";
import { s } from "./styles";

const COMANDA = { label: "Comanda", accion: "Comanda", icono: "receipt-outline" };
const COBRAR = { label: "Cobrar", accion: "Pago", icono: "cash-outline" };

const ESTATUS = {
  pending: {
    label: "Pendiente",
    color: color.warning,
    fondo: color.warningSoft,
    acciones: [
      { label: "Rechazar", accion: "rechazar", tono: "peligro" },
      { label: "Aceptar", accion: "Comanda", icono: "checkmark", tono: "principal" },
    ],
  },
  preparing: {
    label: "En preparación",
    color: color.info,
    fondo: color.infoSoft,
    acciones: [
      { label: "Listo", accion: "listo", icono: "bag-check-outline" },
      { ...COMANDA, tono: "principal" },
    ],
  },
  ready: {
    label: "Listo",
    color: color.success,
    fondo: color.successSoft,
    acciones: [COMANDA, { ...COBRAR, tono: "principal" }],
  },
  completed: {
    label: "Completado",
    color: color.textSecondary,
    fondo: color.background,
    acciones: [],
  },
  cancelled: {
    label: "Cancelado",
    color: color.danger,
    fondo: color.dangerSoft,
    acciones: [],
  },
};

const TONOS = {
  principal: { estilo: s.accionPrincipal, color: color.textOnPrimary },
  peligro: { estilo: s.accionPeligro, color: color.danger },
  normal: { estilo: s.accionNormal, color: color.title },
};

const ARTICULOS_VISIBLES = 4;

// Con la letra del sistema al máximo los botones se cortaban.
const Texto = (props) => <Text maxFontSizeMultiplier={1.15} {...props} />;

const estadoImpresion = (comanda) => {
  if (Number(comanda?.ESTATUS) === 4) return "Cuenta impresa";
  if (Number(comanda?.CONT_IMPRESO) > 0) return "Comanda impresa";
  return null;
};

/**
 * `comanda`: la que ya se abrió para este pedido en el dispositivo, si hay.
 * `enProceso`: acción que se está ejecutando en este pedido, o null.
 */
const PedidoEnLineaCard = ({
  order,
  comanda,
  onTocar,
  onAccion,
  enProceso,
  bloqueado,
}) => {
  const estatus = ESTATUS[order.status] ?? ESTATUS.pending;
  const articulos = order.items || [];
  const ocultos = articulos.length - ARTICULOS_VISIBLES;
  const impresion = estadoImpresion(comanda);

  return (
    <Pressable
      style={({ pressed }) => [s.card, pressed && s.presionado]}
      onPress={() => onTocar(order)}
      disabled={bloqueado || estatus.acciones.length === 0}
    >
      <View style={[s.franja, { backgroundColor: estatus.color }]} />

      <View style={s.contenido}>
        <View style={s.fila}>
          <View style={[s.estatus, { backgroundColor: estatus.fondo }]}>
            <Texto style={[s.estatusTexto, { color: estatus.color }]}>
              {estatus.label}
            </Texto>
          </View>
          <Texto style={s.tiempo} numberOfLines={1}>
            {haceCuanto(order.createdAt)}
          </Texto>
        </View>

        <View>
          <View style={s.fila}>
            <Texto style={s.cliente} numberOfLines={2}>
              {order.customerName}
            </Texto>
            <Texto style={s.total}>{dinero(order.total)}</Texto>
          </View>
          <View style={s.dato}>
            <Ionicons
              name={iconoEntrega(order)}
              size={normalize(15)}
              color={color.primaryDark}
            />
            <Texto style={s.datoTexto} numberOfLines={1}>
              {textoEntrega(order)} · {textoArticulos(order)}
            </Texto>
          </View>
          {order.deliveryAddress ? (
            <View style={s.dato}>
              <Ionicons
                name="location-outline"
                size={normalize(15)}
                color={color.textMuted}
              />
              <Texto style={s.datoTexto} numberOfLines={2}>
                {order.deliveryAddress}
              </Texto>
            </View>
          ) : null}
        </View>

        <View style={s.articulos}>
          {articulos.slice(0, ARTICULOS_VISIBLES).map((item) => (
            <View key={item.id} style={s.articulo}>
              <Texto style={s.cantidad}>{item.quantity}×</Texto>
              <Texto style={s.articuloNombre} numberOfLines={2}>
                {item.articleName}
              </Texto>
            </View>
          ))}
          {ocultos > 0 ? (
            <Texto style={s.mas}>
              {ocultos === 1 ? "y 1 más" : `y ${ocultos} más`}
            </Texto>
          ) : null}
        </View>

        {order.notes ? (
          <View style={s.dato}>
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={normalize(15)}
              color={color.warning}
            />
            <Texto style={s.datoTexto} numberOfLines={2}>
              {order.notes}
            </Texto>
          </View>
        ) : null}

        {impresion ? (
          <View style={s.dato}>
            <Ionicons
              name="print-outline"
              size={normalize(15)}
              color={color.success}
            />
            <Texto style={[s.datoTexto, s.impresa]}>{impresion}</Texto>
          </View>
        ) : null}

        {estatus.acciones.length > 0 ? (
          <View style={s.acciones}>
            {estatus.acciones.map(({ label, accion, icono, tono = "normal" }) => (
              <Pressable
                key={accion}
                style={({ pressed }) => [
                  s.accion,
                  TONOS[tono].estilo,
                  (pressed || bloqueado) && s.atenuado,
                ]}
                onPress={() => onAccion(order, accion)}
                disabled={bloqueado}
              >
                {enProceso === accion ? (
                  <ActivityIndicator size="small" color={TONOS[tono].color} />
                ) : (
                  <>
                    {icono ? (
                      <Ionicons
                        name={icono}
                        size={normalize(16)}
                        color={TONOS[tono].color}
                      />
                    ) : null}
                    <Texto
                      style={[s.accionTexto, { color: TONOS[tono].color }]}
                      numberOfLines={1}
                    >
                      {label}
                    </Texto>
                  </>
                )}
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
};

export default memo(PedidoEnLineaCard);
