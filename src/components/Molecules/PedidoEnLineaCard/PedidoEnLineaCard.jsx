import { Ionicons } from "@expo/vector-icons";
import { memo } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import {
  dinero,
  haceCuanto,
  iconoEntrega,
  textoEntrega,
} from "../../../utils/digitalOrders/formato";
import { normalize } from "../../../utils/funcionesMaquetado/responsiveWH";
import { color } from "../../../utils/theme";
import { s } from "./styles";

const ESTATUS = {
  pending: {
    label: "Pendiente",
    color: color.warning,
    fondo: color.warningSoft,
    acciones: [
      { label: "Rechazar", status: "cancelled", peligro: true },
      { label: "Aceptar", status: "preparing", icono: "checkmark" },
    ],
  },
  preparing: {
    label: "En preparación",
    color: color.info,
    fondo: color.infoSoft,
    acciones: [
      { label: "Marcar listo", status: "ready", icono: "restaurant" },
    ],
  },
  ready: {
    label: "Listo",
    color: color.success,
    fondo: color.successSoft,
    acciones: [
      { label: "Completar", status: "completed", icono: "checkmark-done" },
    ],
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

const Dato = ({ icono, children }) => (
  <View style={s.dato}>
    <Ionicons name={icono} size={normalize(15)} color={color.textMuted} />
    <Text style={s.datoTexto}>{children}</Text>
  </View>
);

/** `actualizando`: estatus que se está enviando para este pedido, o null. */
const PedidoEnLineaCard = ({ order, onAction, actualizando, bloqueado }) => {
  const estatus = ESTATUS[order.status] ?? ESTATUS.pending;

  return (
    <View style={s.card}>
      <View style={[s.franja, { backgroundColor: estatus.color }]} />

      <View style={s.contenido}>
        <View style={s.encabezado}>
          <View style={[s.icono, { backgroundColor: estatus.fondo }]}>
            <Ionicons
              name={iconoEntrega(order)}
              size={normalize(22)}
              color={estatus.color}
            />
          </View>
          <View style={s.encabezadoInfo}>
            <Text style={s.cliente} numberOfLines={2}>
              {order.customerName}
            </Text>
            <Text style={s.subtitulo}>
              {textoEntrega(order)} · {haceCuanto(order.createdAt)}
            </Text>
          </View>
          <View style={[s.estatus, { backgroundColor: estatus.fondo }]}>
            <Text style={[s.estatusTexto, { color: estatus.color }]}>
              {estatus.label}
            </Text>
          </View>
        </View>

        <View style={s.articulos}>
          {(order.items || []).map((item) => (
            <View key={item.id} style={s.articulo}>
              <View style={s.cantidad}>
                <Text style={s.cantidadTexto}>{item.quantity}</Text>
              </View>
              <View style={s.articuloInfo}>
                <Text style={s.articuloNombre}>{item.articleName}</Text>
                {(item.complements || []).map((c) => (
                  <Text key={c.id} style={s.complemento}>
                    + {c.quantity > 1 ? `${c.quantity} ` : ""}
                    {c.complementName}
                  </Text>
                ))}
                {item.notes ? (
                  <Text style={s.notaArticulo}>{item.notes}</Text>
                ) : null}
              </View>
              <Text style={s.importe}>{dinero(item.lineTotal)}</Text>
            </View>
          ))}
        </View>

        {order.notes ? (
          <View style={s.nota}>
            <Ionicons
              name="chatbubble-ellipses"
              size={normalize(15)}
              color={color.warning}
            />
            <Text style={s.notaTexto}>{order.notes}</Text>
          </View>
        ) : null}

        <View style={s.datos}>
          <Dato icono="call-outline">{order.customerPhone}</Dato>
          {order.deliveryAddress ? (
            <Dato icono="location-outline">{order.deliveryAddress}</Dato>
          ) : null}
          {order.paymentMethodName ? (
            <Dato icono="wallet-outline">{order.paymentMethodName}</Dato>
          ) : null}
        </View>

        <View style={s.pie}>
          <View style={s.filaTotal}>
            <Text style={s.totalEtiqueta}>
              {Number(order.shippingCost) > 0
                ? `Total (envío ${dinero(order.shippingCost)})`
                : "Total"}
            </Text>
            <Text style={s.total}>{dinero(order.total)}</Text>
          </View>

          {estatus.acciones.length > 0 ? (
            <View style={s.acciones}>
              {estatus.acciones.map((accion) => {
                const tono = accion.peligro ? color.danger : color.textOnPrimary;
                return (
                  <Pressable
                    key={accion.status}
                    style={({ pressed }) => [
                      s.accion,
                      accion.peligro ? s.accionPeligro : s.accionPrincipal,
                      (pressed || bloqueado) && s.atenuado,
                    ]}
                    onPress={() => onAction(order, accion.status)}
                    disabled={bloqueado}
                  >
                    {actualizando === accion.status ? (
                      <ActivityIndicator size="small" color={tono} />
                    ) : (
                      <>
                        {accion.icono ? (
                          <Ionicons
                            name={accion.icono}
                            size={normalize(16)}
                            color={tono}
                          />
                        ) : null}
                        <Text style={[s.accionTexto, { color: tono }]}>
                          {accion.label}
                        </Text>
                      </>
                    )}
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
};

export default memo(PedidoEnLineaCard);
