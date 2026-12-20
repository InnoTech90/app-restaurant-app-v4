import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter, useSegments } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { integracionPedidosEnLinea } from "../../../screens/(auth)/PedidoEnLinea/integracion";
import { obtenerMensajeErrorRed } from "../../../utils/ConeccionAInternet/ConeccionAInternet";
import {
  aplicarPedido,
  cerrarAvisoPedido,
  cerrarAvisosPedidos,
  refreshDigitalOrdersBadge,
  usePedidosEnLinea,
} from "../../../utils/digitalOrders/badgeStore";
import {
  dinero,
  iconoEntrega,
  textoArticulos,
  textoEntrega,
} from "../../../utils/digitalOrders/formato";
import { irAPedidosEnLinea } from "../../../utils/digitalOrders/navegacion";
import {
  detenerSonidoPedido,
  iniciarSonidoPedido,
} from "../../../utils/digitalOrders/sonido";
import { normalize } from "../../../utils/funcionesMaquetado/responsiveWH";
import { color, gradient } from "../../../utils/theme";
import { s } from "./styles";

/**
 * Aviso de pedido en línea nuevo, encima de cualquier pantalla y con sonido
 * hasta que se atiende. "Ver" abre Pedido en línea; "Aceptar" lo pasa a
 * preparación sin salir de donde está el mesero.
 */
const AlertaPedidoEnLinea = () => {
  const router = useRouter();
  const segments = useSegments();
  const { porAvisar } = usePedidosEnLinea();
  const pedido = porAvisar[0] ?? null;
  const id = pedido?.id ?? null;
  const [aceptando, setAceptando] = useState(false);
  const [error, setError] = useState("");
  const [enPrimerPlano, setEnPrimerPlano] = useState(
    AppState.currentState !== "background",
  );

  useEffect(() => {
    const sub = AppState.addEventListener("change", (estado) =>
      setEnPrimerPlano(estado !== "background"),
    );
    return () => sub.remove();
  }, []);

  useEffect(() => {
    setError("");
    if (!id || !enPrimerPlano) return undefined;
    iniciarSonidoPedido();
    return detenerSonidoPedido;
  }, [id, enPrimerPlano]);

  if (!pedido) return null;

  const ver = () => {
    cerrarAvisosPedidos();
    irAPedidosEnLinea(router, segments);
  };

  const aceptar = async () => {
    detenerSonidoPedido();
    setError("");
    setAceptando(true);
    try {
      aplicarPedido(
        await integracionPedidosEnLinea.actualizarEstatus(id, "preparing"),
      );
      cerrarAvisoPedido(id);
    } catch (e) {
      setError(
        obtenerMensajeErrorRed(e?.cause ?? e, e?.message) ||
          "No se pudo aceptar el pedido.",
      );
      // Si otro lo atendió antes, la consulta lo quita del aviso.
      refreshDigitalOrdersBadge();
    } finally {
      setAceptando(false);
    }
  };

  const enEspera = porAvisar.length - 1;

  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={() => cerrarAvisoPedido(id)}
    >
      <View style={s.fondo}>
        <View style={s.tarjeta}>
          <LinearGradient
            colors={gradient.brand}
            start={gradient.brandStart}
            end={gradient.brandEnd}
            style={s.encabezado}
          >
            <View style={s.icono}>
              <Ionicons
                name="notifications"
                size={normalize(30)}
                color={color.primary}
              />
            </View>
            <Text style={s.titulo}>¡Tienes un pedido en línea!</Text>
            {enEspera > 0 ? (
              <Text style={s.enEspera}>
                {enEspera === 1 ? "Hay 1 más en espera" : `Hay ${enEspera} más en espera`}
              </Text>
            ) : null}
          </LinearGradient>

          <View style={s.cuerpo}>
            <View style={s.filaCliente}>
              <Text style={s.cliente} numberOfLines={2}>
                {pedido.customerName}
              </Text>
              <Text style={s.total}>{dinero(pedido.total)}</Text>
            </View>
            <View style={s.filaEntrega}>
              <Ionicons
                name={iconoEntrega(pedido)}
                size={normalize(16)}
                color={color.primaryDark}
              />
              <Text style={s.entrega}>
                {textoEntrega(pedido)} · {textoArticulos(pedido)}
              </Text>
            </View>

            <ScrollView style={s.articulos} contentContainerStyle={s.articulosContenido}>
              {(pedido.items || []).map((item) => (
                <View key={item.id} style={s.articulo}>
                  <Text style={s.cantidad}>{item.quantity}×</Text>
                  <Text style={s.articuloNombre}>{item.articleName}</Text>
                </View>
              ))}
            </ScrollView>

            {error ? <Text style={s.error}>{error}</Text> : null}

            <View style={s.botones}>
              <Pressable
                style={({ pressed }) => [s.boton, s.botonVer, pressed && s.presionado]}
                onPress={ver}
                disabled={aceptando}
              >
                <Text style={s.botonVerTexto}>Ver</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [s.boton, s.botonAceptar, pressed && s.presionado]}
                onPress={aceptar}
                disabled={aceptando}
              >
                {aceptando ? (
                  <ActivityIndicator color={color.textOnPrimary} />
                ) : (
                  <Text style={s.botonAceptarTexto}>Aceptar</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
};

export default AlertaPedidoEnLinea;
