import { SINCRONIZACION_AUTOMATICA_EVENT } from "../../../utils/http/sincronizarEnSegundoPlano";
import { Ionicons } from "@expo/vector-icons";
import HeaderBar from "../../../components/atoms/HeaderBar/HeaderBar";
import { LinearGradient } from "../../../components/atoms/FondoSolido/FondoSolido";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  DeviceEventEmitter,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Button from "../../../components/atoms/Button/Button";
import EstatusSincronizado from "../../../components/atoms/EstatusSincronizado/EstatusSincronizado";
import ModalWarning from "../../../components/Molecules/ModalWarning/ModalWarning";
import RecoverButton from "../../../components/atoms/RecoverButton/RecoverButton";
import {
  MENSAJE_SIN_INTERNET,
  obtenerMensajeErrorRed,
  verificarConexionInternet,
} from "../../../utils/ConeccionAInternet/ConeccionAInternet";
import { mostrarAviso } from "../../../utils/avisoModal";
import {
  CONTENT_MAX_WIDTH,
  listColumns,
  normalize,
} from "../../../utils/funcionesMaquetado/responsiveWH";
import { gb } from "../../globalStyles";
import { Database } from "./Database";
import { integracionClientes } from "./integracion";
import { s } from "./styles";

import { color as tema } from "../../../utils/theme";
const COLUMN_GAP = normalize(12);
const LIST_PADDING_H = normalize(14);
const COLUMN_WIDTH =
  listColumns > 1
    ? (CONTENT_MAX_WIDTH -
        LIST_PADDING_H * 2 -
        COLUMN_GAP * (listColumns - 1)) /
      listColumns
    : undefined;

const GRADIENTE_PENDIENTE = ["#F5D9A8", "#FFF4E0"];

/* ─── Card de un cliente ───────────────────────────────────────── */
const ClienteCard = ({ cliente, onPress, onInactivar, onReactivar }) => {
  const iniciales = cliente.NOMBRE
    ? cliente.NOMBRE.split(" ")
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase())
        .join("")
    : "?";
  const inactivo = Number(cliente.ACTIVO ?? 1) === 0;
  const pendienteSync = !cliente.SINCRONIZADO;
  const coloresAccent = inactivo
    ? ["#E5484D", "#E5484D"]
    : pendienteSync
      ? GRADIENTE_PENDIENTE
      : gb.gradient_blue;

  return (
    <Pressable
      style={({ pressed }) => [
        s.card,
        inactivo && s.cardInactiva,
        pendienteSync && !inactivo && s.cardPendiente,
        { opacity: pressed ? 0.85 : 1 },
      ]}
      onPress={onPress}
    >
      <View style={s.cardBody}>
        {/* Fila superior: avatar a la izquierda y acciones a la derecha.
            El nombre va debajo a todo lo ancho para que no se parta en
            columnas angostas (tablet con 2 columnas). */}
        <View style={s.cardTopRow}>
          <LinearGradient
            style={s.cardAvatar}
            colors={coloresAccent}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <Text
              style={[
                s.cardAvatarText,
                pendienteSync && !inactivo && { color: tema.warning },
              ]}
            >
              {iniciales}
            </Text>
          </LinearGradient>
          <View style={s.cardActions}>
            <EstatusSincronizado sincronizado={!!cliente.SINCRONIZADO} />
            {!inactivo && (
              <Pressable
                style={({ pressed }) => [
                  s.cardDeleteBtn,
                  pressed && { opacity: 0.75 },
                ]}
                onPress={(e) => {
                  e?.stopPropagation?.();
                  onInactivar?.(cliente);
                }}
                hitSlop={8}
              >
                <Ionicons
                  name="person-remove-outline"
                  size={normalize(15)}
                  color="#E5484D"
                />
              </Pressable>
            )}
            {inactivo && (
              <Pressable
                style={({ pressed }) => [
                  s.cardDeleteBtn,
                  s.cardReactivarBtn,
                  pressed && { opacity: 0.75 },
                ]}
                onPress={(e) => {
                  e?.stopPropagation?.();
                  onReactivar?.(cliente);
                }}
                hitSlop={8}
                accessibilityLabel={`Reactivar a ${cliente.NOMBRE}`}
              >
                <Ionicons
                  name="person-add-outline"
                  size={normalize(15)}
                  color={gb.green600}
                />
              </Pressable>
            )}
          </View>
        </View>
        <View style={s.cardNameBlock}>
          <Text style={s.cardName} numberOfLines={2}>
            {cliente.NOMBRE}
          </Text>
          <View style={s.cardBadges}>
            <View style={s.cardKey}>
              <Text style={s.cardKeyText}>Clave #{cliente.DINNER_KEY}</Text>
            </View>
            {pendienteSync && (
              <View style={s.cardPendienteBadge}>
                <Text style={s.cardPendienteBadgeText}>Por sincronizar</Text>
              </View>
            )}
            {inactivo && (
              <View style={s.cardInactivoBadge}>
                <Text style={s.cardInactivoBadgeText}>Inactivo</Text>
              </View>
            )}
          </View>
        </View>

        {(!!cliente.TELEFONO || !!cliente.CORREO || !!cliente.DIRECCION) && (
          <View style={s.cardDetails}>
            {!!cliente.TELEFONO && (
              <View style={s.cardInfoRow}>
                <Ionicons
                  name="call-outline"
                  size={normalize(15)}
                  color={gb.blue500}
                />
                <Text style={s.cardInfoText}>{cliente.TELEFONO}</Text>
              </View>
            )}

            {!!cliente.CORREO && (
              <View style={s.cardInfoRow}>
                <Ionicons
                  name="mail-outline"
                  size={normalize(15)}
                  color={gb.purple550}
                />
                <Text style={s.cardInfoText} numberOfLines={1}>
                  {cliente.CORREO}
                </Text>
              </View>
            )}

            {!!cliente.DIRECCION && (
              <View style={s.cardInfoRow}>
                <Ionicons
                  name="location-outline"
                  size={normalize(15)}
                  color={gb.red400}
                />
                <Text style={s.cardInfoText} numberOfLines={1}>
                  {cliente.DIRECCION}
                </Text>
              </View>
            )}
          </View>
        )}
      </View>
    </Pressable>
  );
};

/* ─── Pantalla principal ───────────────────────────────────────── */
const Clientes = () => {
  const router = useRouter();
  const [clientes, setClientes] = useState([]);
  const [refrescando, setRefrescando] = useState(false);
  const [actualizando, setActualizando] = useState(false);
  const [clienteAInactivar, setClienteAInactivar] = useState(null);
  const [clienteAReactivar, setClienteAReactivar] = useState(null);

  const cargar = async () => {
    try {
      const res = await Database.getClientes();
      setClientes(res ?? []);
    } catch (e) {
      console.error("Error al obtener clientes:", e);
    }
  };

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, []),
  );

  // Refrescar el estado "por sincronizar" cuando termina una subida automática.
  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(SINCRONIZACION_AUTOMATICA_EVENT, (e) => {
      if (e?.modulo === "clientes") cargar();
    });
    return () => sub.remove();
  }, []);

  const onRefresh = async () => {
    setRefrescando(true);
    await cargar();
    setRefrescando(false);
  };

  const irAEditar = (cliente) => {
    router.push({
      pathname: "/Clientes/Editar",
      params: { data: JSON.stringify(cliente) },
    });
  };

  const irAAgregar = () => {
    router.push({ pathname: "/Clientes/Agregar" });
  };

  const confirmarInactivarCliente = async () => {
    if (!clienteAInactivar?.ID) return;
    try {
      await Database.inactivarCliente(clienteAInactivar.ID);
      setClienteAInactivar(null);
      await cargar();
    } catch (e) {
      console.error("Error al inactivar cliente:", e);
      mostrarAviso({
        type: "danger",
        title: "Error",
        message: "No se pudo inactivar el cliente.",
      });
    }
  };

  const confirmarReactivarCliente = async () => {
    if (!clienteAReactivar?.ID) return;
    try {
      await Database.reactivarCliente(clienteAReactivar.ID);
      setClienteAReactivar(null);
      await cargar();
    } catch (e) {
      console.error("Error al reactivar cliente:", e);
      mostrarAviso({
        type: "danger",
        title: "Error",
        message: "No se pudo reactivar el cliente.",
      });
    }
  };

  // Un solo botón: sube lo pendiente (nuevos, editados, inactivados) y luego
  // baja la lista del panel. Si la subida falla no se baja nada.
  const handleActualizar = async () => {
    if (actualizando) return;
    const hayInternet = await verificarConexionInternet();
    if (!hayInternet) {
      mostrarAviso({
        type: "warning",
        title: "Sin conexión",
        message: MENSAJE_SIN_INTERNET,
      });
      return;
    }

    try {
      setActualizando(true);
      // sincronizar() ya descarga al terminar cuando hubo algo que subir.
      const { sincronizados } = await integracionClientes.sincronizar();
      if (sincronizados === 0) await integracionClientes.actualizar();
      await cargar();
      mostrarAviso({
        type: "info",
        title: "Clientes actualizados",
        message:
          sincronizados > 0
            ? `Se subieron ${sincronizados} cambio(s) y se descargaron los clientes del panel.`
            : "Se descargaron los clientes del panel. No había cambios por subir.",
      });
    } catch (e) {
      await cargar().catch(() => {});
      mostrarAviso({
        type: "warning",
        title: "Actualizar",
        message: obtenerMensajeErrorRed(
          e,
          "No se pudieron actualizar los clientes. Los cambios siguen guardados en la tablet.",
        ),
      });
    } finally {
      setActualizando(false);
    }
  };

  return (
    <SafeAreaView
      edges={["bottom"]}
      style={{ flex: 1, backgroundColor: tema.background }}
    >
      {/* Header */}
      <HeaderBar style={s.header}>
        <RecoverButton />
        <Text style={s.headerTitle}>Clientes</Text>
        <Button style={s.btnAdd} onPress={irAAgregar}>
          <Ionicons name="add" size={normalize(20)} color="#4F5FE0" />
        </Button>
      </HeaderBar>

      {/* Lista */}
      <View style={s.body}>
        {clientes.length > 0 && (
          <View style={s.leyendaColores}>
            <View style={s.leyendaItem}>
              <LinearGradient
                colors={gb.gradient_blue}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={s.leyendaMuestra}
              />
              <Text style={s.leyendaTexto}>Al día</Text>
            </View>
            <View style={s.leyendaItem}>
              <LinearGradient
                colors={GRADIENTE_PENDIENTE}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={s.leyendaMuestra}
              />
              <Text style={s.leyendaTexto}>Clientes por sincronizar</Text>
            </View>
          </View>
        )}
        <FlatList
          data={clientes}
          keyExtractor={(item) => String(item.ID)}
          numColumns={listColumns}
          key={`clientes-${listColumns}`}
          // En Android, recortar celdas fuera de pantalla dejaba tarjetas en
          // blanco al hacer scroll (reporte en tablet, 2026-11-21).
          removeClippedSubviews={false}
          columnWrapperStyle={
            listColumns > 1
              ? {
                  gap: COLUMN_GAP,
                  alignItems: "stretch",
                  justifyContent: "flex-start",
                  marginBottom: normalize(2),
                }
              : undefined
          }
          contentContainerStyle={[
            s.listContent,
            clientes.length === 0 && { flexGrow: 1 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refrescando}
              onRefresh={onRefresh}
              colors={gb.gradient_blue}
            />
          }
          renderItem={({ item }) => (
            <View
              style={
                listColumns > 1
                  ? { width: COLUMN_WIDTH, minWidth: 0 }
                  : undefined
              }
            >
              <ClienteCard
                cliente={item}
                onPress={() => irAEditar(item)}
                onInactivar={setClienteAInactivar}
                onReactivar={setClienteAReactivar}
              />
            </View>
          )}
          ListEmptyComponent={
            <View style={s.emptyContainer}>
              <Ionicons
                name="people-outline"
                size={normalize(52)}
                color={gb.gray300}
              />
              <Text style={s.emptyText}>Sin clientes registrados</Text>
            </View>
          }
        />
      </View>

      <ModalWarning
        visible={!!clienteAInactivar}
        type="danger"
        title="Inactivar cliente"
        message={`¿Inactivar a "${clienteAInactivar?.NOMBRE ?? "este cliente"}"? Quedará pendiente de sincronizar.`}
        confirmText="Inactivar"
        cancelText="Cancelar"
        onCancel={() => setClienteAInactivar(null)}
        onConfirm={confirmarInactivarCliente}
      />

      <ModalWarning
        visible={!!clienteAReactivar}
        type="info"
        title="Reactivar cliente"
        message={`¿Reactivar a "${clienteAReactivar?.NOMBRE ?? "este cliente"}"? Volverá a aparecer al asignar clientes y quedará pendiente de sincronizar.`}
        confirmText="Reactivar"
        cancelText="Cancelar"
        onCancel={() => setClienteAReactivar(null)}
        onConfirm={confirmarReactivarCliente}
      />

      <LinearGradient
        style={s.footer}
        colors={[tema.surface, tema.surface]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
      >
        <Button
          style={s.btnSync}
          onPress={handleActualizar}
          disabled={actualizando}
        >
          <Ionicons name="sync-outline" size={normalize(20)} color="#4F5FE0" />
          <Text style={s.btnSyncText}>
            {actualizando ? "Actualizando..." : "Actualizar"}
          </Text>
        </Button>
      </LinearGradient>
    </SafeAreaView>
  );
};

export default Clientes;
