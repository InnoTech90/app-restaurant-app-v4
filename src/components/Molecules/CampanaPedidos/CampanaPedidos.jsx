import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePedidosEnLinea } from "../../../utils/digitalOrders/badgeStore";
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

/**
 * Campana del encabezado con los pedidos en línea sin aceptar. Solo aparece
 * en el dispositivo que recibe pedidos.
 */
const CampanaPedidos = ({ onVerPedidos }) => {
  const { recibe, pendientes } = usePedidosEnLinea();
  const insets = useSafeAreaInsets();
  const [abierta, setAbierta] = useState(false);

  if (!recibe) return null;

  const cerrar = () => setAbierta(false);
  const verPedidos = () => {
    cerrar();
    onVerPedidos();
  };

  return (
    <>
      <Pressable
        style={s.boton}
        onPress={() => setAbierta(true)}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={`Notificaciones, ${pendientes.length} pedidos en línea sin aceptar`}
      >
        <Ionicons
          name={pendientes.length > 0 ? "notifications" : "notifications-outline"}
          size={normalize(19)}
          color="#FFFFFF"
        />
        {pendientes.length > 0 ? (
          <View style={s.contador}>
            <Text style={s.contadorTexto}>
              {pendientes.length > 9 ? "9+" : pendientes.length}
            </Text>
          </View>
        ) : null}
      </Pressable>

      <Modal
        visible={abierta}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={cerrar}
      >
        <Pressable
          style={[s.fondo, { paddingTop: insets.top + normalize(64) }]}
          onPress={cerrar}
        >
          {/* Evita que tocar el panel lo cierre */}
          <Pressable style={s.panel} onPress={() => {}}>
            <Text style={s.titulo}>Notificaciones</Text>
            {pendientes.length === 0 ? (
              <View style={s.vacio}>
                <Ionicons
                  name="notifications-off-outline"
                  size={normalize(30)}
                  color={color.textMuted}
                />
                <Text style={s.vacioTexto}>No hay pedidos en línea nuevos</Text>
              </View>
            ) : (
              <ScrollView style={s.lista}>
                {pendientes.map((pedido) => (
                  <Pressable
                    key={pedido.id}
                    style={({ pressed }) => [s.fila, pressed && s.filaPresionada]}
                    onPress={verPedidos}
                  >
                    <View style={s.filaIcono}>
                      <Ionicons
                        name={iconoEntrega(pedido)}
                        size={normalize(18)}
                        color={color.primaryDark}
                      />
                    </View>
                    <View style={s.filaInfo}>
                      <Text style={s.filaNombre} numberOfLines={1}>
                        {pedido.customerName}
                      </Text>
                      <Text style={s.filaDetalle} numberOfLines={1}>
                        {textoEntrega(pedido)} · {textoArticulos(pedido)}
                      </Text>
                    </View>
                    <View style={s.filaDerecha}>
                      <Text style={s.filaNombre}>{dinero(pedido.total)}</Text>
                      <Text style={s.filaDetalle}>
                        {haceCuanto(pedido.createdAt)}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
            )}
            <Pressable style={s.verTodos} onPress={verPedidos}>
              <Text style={s.verTodosTexto}>Ver pedidos en línea</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
};

export default CampanaPedidos;
