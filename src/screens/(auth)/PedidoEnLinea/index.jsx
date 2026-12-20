import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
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
import { notaDeVenta } from "../../../utils/digitalOrders/comandaPedido";
import { subirVentasPendientes } from "../../../utils/http/subirVentasPendientes";
import { subscribeDigitalOrders } from "../../../utils/digitalOrders/socket";
import { normalize } from "../../../utils/funcionesMaquetado/responsiveWH";
import { color } from "../../../utils/theme";
import PedidoEnLineaDatabase from "./database";
import { completarPedido, conciliarPedidos } from "./flujo";
import { integracionPedidosEnLinea } from "./integracion";
import { columnas, s } from "./styles";

// `historial`: no vienen en la lista de activos y se piden aparte.
const FILTROS = [
  { key: "active", label: "Activos" },
  { key: "pending", label: "Pendientes" },
  { key: "preparing", label: "Preparación" },
  { key: "ready", label: "Listos" },
  { key: "completed", label: "Completados", historial: true },
  { key: "cancelled", label: "Cancelados", historial: true },
];

const VACIOS = {
  active: "No hay pedidos por atender",
  pending: "No hay pedidos por aceptar",
  preparing: "No hay pedidos en preparación",
  ready: "No hay pedidos listos para entregar",
  completed: "Aún no hay pedidos completados",
  cancelled: "No hay pedidos cancelados",
};

const SIN_COMANDAS = new Map();

export default function PedidoEnLinea() {
  const router = useRouter();
  const [filtro, setFiltro] = useState(FILTROS[0]);
  const [activos, setActivos] = useState([]);
  const [historial, setHistorial] = useState([]);
  // Comandas abiertas en este dispositivo, por id de pedido.
  const [comandas, setComandas] = useState(SIN_COMANDAS);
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
        const conciliado = await conciliarPedidos(enCurso);
        if (!vigente()) return;
        setComandas(conciliado.comandas);
        setActivos(enCurso.filter((p) => !conciliado.completados.has(p.id)));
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

  const ejecutar = async (order, accion, tarea) => {
    setActualizando({ id: order.id, accion });
    try {
      await tarea();
    } catch (error) {
      mostrarAviso({
        type: "danger",
        title: "No se pudo actualizar",
        message:
          obtenerMensajeErrorRed(error?.cause ?? error, error?.message) ||
          "No se pudo actualizar el pedido.",
      });
      // Pudo atenderse en otro dispositivo.
      cargar({ silencioso: true });
    } finally {
      setActualizando(null);
    }
  };

  const cambiarEstatus = async (order, status) =>
    aplicarPedido(
      await integracionPedidosEnLinea.actualizarEstatus(order.id, status),
    );

  /** Mismo proceso que una mesa: comanda → imprimir → pagar. */
  const abrir = (order, pantalla) =>
    ejecutar(order, pantalla, async () => {
      if (order.status === "pending") await cambiarEstatus(order, "preparing");

      const { idComanda, cerrada } =
        await PedidoEnLineaDatabase.abrirComanda(order);
      if (cerrada) {
        await completarPedido(order.id);
        await cargar();
        return;
      }
      router.push({
        pathname: `/PedidoEnLinea/${pantalla}`,
        params: { id_comanda: String(idComanda) },
      });
    });

  const onAccion = async (order, accion) => {
    if (accion === "rechazar") {
      const ok = await confirmarAviso({
        title: "Rechazar pedido",
        message: `El pedido de ${order.customerName} se cancelará y no se podrá recuperar.`,
        confirmText: "Rechazar",
        cancelText: "Volver",
      });
      if (!ok) return;
      await ejecutar(order, accion, async () => {
        await cambiarEstatus(order, "cancelled");
        // Queda en Ventas como cancelada y se sube sola si hay internet
        await PedidoEnLineaDatabase.registrarRechazado(
          order,
          notaDeVenta(order, "Rechazado"),
        );
        subirVentasPendientes();
        await cargar();
      });
      return;
    }
    if (accion === "listo") {
      await ejecutar(order, accion, async () => {
        await cambiarEstatus(order, "ready");
        await cargar();
      });
      return;
    }
    await abrir(order, accion);
  };

  const onTocar = async (order) => {
    if (order.status === "pending") {
      const ok = await confirmarAviso({
        type: "warning",
        title: "Aceptar pedido",
        message: `¿Aceptar el pedido de ${order.customerName} y abrir su comanda?`,
        confirmText: "Aceptar",
        cancelText: "Volver",
      });
      if (!ok) return;
    }
    await abrir(order, "Comanda");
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
        <Text style={s.headerTitle} numberOfLines={1}>
          Pedidos en línea
        </Text>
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
                <Text
                  style={[s.filtroTexto, activo && s.filtroTextoActivo]}
                  maxFontSizeMultiplier={1.15}
                >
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
        numColumns={columnas}
        columnWrapperStyle={columnas > 1 ? s.fila : undefined}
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
              comanda={comandas.get(item.id)}
              onTocar={onTocar}
              onAccion={onAccion}
              bloqueado={Boolean(actualizando)}
              enProceso={
                actualizando?.id === item.id ? actualizando.accion : null
              }
            />
          </View>
        )}
      />
    </SafeAreaView>
  );
}
