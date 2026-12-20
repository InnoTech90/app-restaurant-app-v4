import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import PedidoEnLineaCard from "../../../components/Molecules/PedidoEnLineaCard/PedidoEnLineaCard";
import HeaderBar from "../../../components/atoms/HeaderBar/HeaderBar";
import RecoverButton from "../../../components/atoms/RecoverButton/RecoverButton";
import {
  MENSAJE_NO_SE_PUDO_CONECTAR,
  MENSAJE_SIN_INTERNET,
  obtenerMensajeErrorRed,
  verificarConexionInternet,
} from "../../../utils/ConeccionAInternet/ConeccionAInternet";
import { confirmarAviso, mostrarAviso } from "../../../utils/avisoModal";
import { aplicarPedido } from "../../../utils/digitalOrders/badgeStore";
import { subscribeDigitalOrders } from "../../../utils/digitalOrders/socket";
import {
  listColumns,
  normalize,
} from "../../../utils/funcionesMaquetado/responsiveWH";
import { color } from "../../../utils/theme";
import PedidoEnLineaDatabase from "./database";
import { integracionPedidosEnLinea } from "./integracion";
import { s } from "./styles";

// `historial`: no vienen en la lista de activos y se piden aparte.
const FILTROS = [
  { key: "active", label: "Activos", icono: "flash" },
  { key: "pending", label: "Pendientes", icono: "time" },
  { key: "preparing", label: "Preparación", icono: "flame" },
  { key: "ready", label: "Listos", icono: "bag-check" },
  { key: "completed", label: "Completados", icono: "checkmark-done", historial: true },
  { key: "cancelled", label: "Cancelados", icono: "close-circle", historial: true },
];

const VACIOS = {
  active: "No hay pedidos por atender",
  pending: "No hay pedidos por aceptar",
  preparing: "No hay pedidos en preparación",
  ready: "No hay pedidos listos para entregar",
  completed: "Aún no hay pedidos completados",
  cancelled: "No hay pedidos cancelados",
};

export default function PedidoEnLinea() {
  const [filtro, setFiltro] = useState(FILTROS[0]);
  const [activos, setActivos] = useState([]);
  const [historial, setHistorial] = useState([]);
  const [loading, setLoading] = useState(false);
  const [actualizando, setActualizando] = useState(null);
  // Solo cuenta la última consulta (cambio rápido de pestaña, socket).
  const consultaRef = useRef(0);

  const cargar = useCallback(
    async ({ silencioso = false } = {}) => {
      const consulta = ++consultaRef.current;
      const vigente = () => consulta === consultaRef.current;
      if (!silencioso) setLoading(true);
      try {
        if (!(await verificarConexionInternet())) {
          if (!silencioso && vigente()) {
            mostrarAviso({
              type: "warning",
              title: "Sin internet",
              message: MENSAJE_SIN_INTERNET,
            });
          }
          return;
        }

        const [enCurso, anteriores] = await Promise.all([
          integracionPedidosEnLinea.listar(),
          filtro.historial ? integracionPedidosEnLinea.listar(filtro.key) : [],
        ]);
        if (!vigente()) return;
        setActivos(enCurso);
        setHistorial(anteriores);
      } catch (error) {
        if (silencioso || !vigente()) return;
        mostrarAviso({
          type: "danger",
          title: "No se pudieron cargar",
          message:
            obtenerMensajeErrorRed(
              error,
              error?.message || MENSAJE_NO_SE_PUDO_CONECTAR,
            ) || "No se pudieron cargar los pedidos",
        });
      } finally {
        if (vigente()) setLoading(false);
      }
    },
    [filtro],
  );

  useFocusEffect(
    useCallback(() => {
      cargar();
      return subscribeDigitalOrders(() => cargar({ silencioso: true }));
    }, [cargar]),
  );

  const cambiarFiltro = (nuevo) => {
    if (nuevo.key === filtro.key) return;
    setHistorial([]);
    setFiltro(nuevo);
  };

  const onUpdateStatus = async (order, status) => {
    const id = order?.id;
    if (status === "cancelled") {
      const ok = await confirmarAviso({
        title: "Rechazar pedido",
        message: `El pedido de ${order.customerName} se cancelará y no se podrá recuperar.`,
        confirmText: "Rechazar",
        cancelText: "Volver",
      });
      if (!ok) return;
    }
    setActualizando({ id, status });
    try {
      if (status === "completed") {
        const detalle =
          (await integracionPedidosEnLinea.detalle(id).catch(() => null)) ||
          order;
        const registro =
          await PedidoEnLineaDatabase.registrarVentaDesdePedido(detalle);

        if (!registro?.ok) {
          if (registro?.code === "CAJA_CERRADA") {
            mostrarAviso({
              type: "warning",
              title: "Caja cerrada",
              message:
                "Abre la caja antes de completar el pedido para registrarlo en ventas.",
            });
            return;
          }
          mostrarAviso({
            type: "danger",
            title: "No se registró la venta",
            message: "No se pudo guardar el pedido en ventas.",
          });
          return;
        }
      }

      aplicarPedido(
        await integracionPedidosEnLinea.actualizarEstatus(id, status),
      );
      await cargar();

      if (status === "completed") {
        mostrarAviso({
          type: "success",
          title: "Pedido completado",
          message: "Se registró en Ventas como pedido en línea.",
        });
      }
    } catch (error) {
      mostrarAviso({
        type: "danger",
        title: "No se pudo actualizar",
        message:
          obtenerMensajeErrorRed(error, error?.message) ||
          "No se pudo actualizar el pedido.",
      });
    } finally {
      setActualizando(null);
    }
  };

  const contar = (key) =>
    key === "active"
      ? activos.length
      : activos.filter((p) => p.status === key).length;

  let pedidos = activos;
  if (filtro.historial) pedidos = historial;
  else if (filtro.key !== "active") {
    pedidos = activos.filter((p) => p.status === filtro.key);
  }

  return (
    <SafeAreaView edges={["bottom"]} style={s.pantalla}>
      <HeaderBar style={s.header}>
        <RecoverButton />
        <Text style={s.headerTitle}>Pedidos en línea</Text>
        <Pressable
          style={s.refrescar}
          onPress={() => cargar()}
          accessibilityRole="button"
          accessibilityLabel="Actualizar pedidos"
        >
          <Ionicons
            name="refresh"
            size={normalize(20)}
            color={color.primaryDark}
          />
        </Pressable>
      </HeaderBar>

      <View style={s.filtrosBarra}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.filtros}
        >
          {FILTROS.map((item) => {
            const activo = item.key === filtro.key;
            const cantidad = item.historial ? 0 : contar(item.key);
            return (
              <Pressable
                key={item.key}
                style={[s.filtro, activo && s.filtroActivo]}
                onPress={() => cambiarFiltro(item)}
                accessibilityRole="tab"
                accessibilityState={{ selected: activo }}
              >
                <Ionicons
                  name={item.icono}
                  size={normalize(15)}
                  color={activo ? color.textOnPrimary : color.textSecondary}
                />
                <Text style={[s.filtroTexto, activo && s.filtroTextoActivo]}>
                  {item.label}
                </Text>
                {cantidad > 0 ? (
                  <View style={[s.conteo, activo && s.conteoActivo]}>
                    <Text style={s.conteoTexto}>{cantidad}</Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        style={s.lista}
        data={pedidos}
        keyExtractor={(item) => item.id}
        numColumns={listColumns}
        columnWrapperStyle={listColumns > 1 ? s.fila : undefined}
        contentContainerStyle={s.listContent}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => cargar()}
            colors={[color.primaryDark]}
          />
        }
        ListEmptyComponent={
          !loading ? (
            <View style={s.empty}>
              <View style={s.emptyIcono}>
                <Ionicons
                  name="receipt-outline"
                  size={normalize(38)}
                  color={color.primaryDark}
                />
              </View>
              <Text style={s.emptyTitulo}>{VACIOS[filtro.key]}</Text>
              {!filtro.historial ? (
                <Text style={s.emptyTexto}>
                  Los pedidos del menú digital aparecen aquí al instante.
                </Text>
              ) : null}
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <View style={s.celda}>
            <PedidoEnLineaCard
              order={item}
              onAction={onUpdateStatus}
              bloqueado={Boolean(actualizando)}
              actualizando={
                actualizando?.id === item.id ? actualizando.status : null
              }
            />
          </View>
        )}
      />
    </SafeAreaView>
  );
}
