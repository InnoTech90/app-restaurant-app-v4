import { Ionicons } from "@expo/vector-icons";
import HeaderBar from "../../../components/atoms/HeaderBar/HeaderBar";
import { LinearGradient } from "../../../components/atoms/FondoSolido/FondoSolido";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  Text,
  View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import GeneralModal from "../../../components/atoms/GeneralModal/GeneralModal";
import RecoverButton from "../../../components/atoms/RecoverButton/RecoverButton";
import { confirmarAviso, mostrarAviso } from "../../../utils/avisoModal";
import { verificarConexionInternet } from "../../../utils/ConeccionAInternet/ConeccionAInternet";
import { initializeSchema } from "../../../utils/db";
import {
  listColumns,
  normalize,
} from "../../../utils/funcionesMaquetado/responsiveWH";
import { gb } from "../../globalStyles";
import { integracionPantallaDeCarga } from "../PantallaDeCarga/integracion";
import { Database } from "./Database";
import { imprimirPrueba } from "../../../utils/impresion";
import {
  buscarCercanas,
  emparejar,
  listarEmparejadas,
  olvidar,
} from "../../../utils/impresion/impresora";
import s from "./styles";

import { color as tema } from "../../../utils/theme";

// ─────────────────────────────────────────────────────────────────────────────
//  Subcomponente: tarjeta de punto de impresión
// ─────────────────────────────────────────────────────────────────────────────
const PrinterCard = ({
  item,
  onVincular,
  onDesvincular,
  onTest,
  vinculando,
  pruebaBloqueada,
  pruebaMandada,
}) => {
  const linked = !!item.ID_IMPRESORA;
  return (
    <View style={s.card}>
      <View style={s.cardTop}>
        {/* Icono */}
        <View style={[s.iconBox, linked && s.iconBoxLinked]}>
          <Ionicons
            name="print"
            size={normalize(24)}
            color={linked ? gb.green500 : gb.blue550}
          />
        </View>

        {/* Info */}
        <View style={s.cardInfo}>
          <Text style={s.cardNombre}>{item.NOMBRE}</Text>
          <View style={s.statusRow}>
            <View
              style={[
                s.statusDot,
                { backgroundColor: linked ? gb.green500 : gb.gray400 },
              ]}
            />
            <Text
              style={[
                s.statusText,
                { color: linked ? gb.green500 : gb.gray400 },
              ]}
            >
              {linked ? "Vinculada" : "Sin vincular"}
            </Text>
          </View>
          {linked && (
            <Text style={s.macText} numberOfLines={1}>
              {item.ID_IMPRESORA}
            </Text>
          )}
        </View>
      </View>

      {/* Acciones */}
      <View style={s.cardActions}>
        {linked ? (
          <>
            <Pressable
              style={[s.btnTest, pruebaBloqueada && { opacity: 0.65 }]}
              onPress={() => onTest(item)}
              disabled={pruebaBloqueada}
            >
              <Ionicons
                name={pruebaMandada ? "paper-plane" : "checkmark-circle"}
                size={normalize(13)}
                color="white"
              />
              <Text style={s.btnText}>
                {pruebaMandada ? "Prueba mandada" : "Prueba"}
              </Text>
            </Pressable>
            <Pressable
              style={s.btnDesvincular}
              onPress={() => onDesvincular(item)}
            >
              <Ionicons name="unlink" size={normalize(13)} color="white" />
              <Text style={s.btnText}>Desvincular</Text>
            </Pressable>
          </>
        ) : (
          <Pressable
            style={[s.btnVincular, vinculando && { opacity: 0.6 }]}
            onPress={() => onVincular(item)}
            disabled={vinculando}
          >
            <Ionicons name="bluetooth" size={normalize(13)} color="white" />
            <Text style={s.btnText}>Vincular</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
//  Subcomponente: impresora Bluetooth
// ─────────────────────────────────────────────────────────────────────────────
const DeviceItem = ({ device, puntos = [], onConnect, onForget, ocupado }) => (
  <View style={s.deviceItem}>
    <View style={s.deviceRow}>
      <View style={s.deviceIconBox}>
        <Ionicons name="print" size={normalize(18)} color={gb.blue550} />
      </View>
      <View style={s.deviceInfo}>
        <Text style={s.deviceName} numberOfLines={2}>
          {device.name || "Impresora sin nombre"}
        </Text>
        <Text style={s.deviceAddress} numberOfLines={1}>
          {device.address}
        </Text>
        {puntos.length > 0 && (
          <Text style={s.deviceUso}>En uso: {puntos.join(", ")}</Text>
        )}
      </View>
    </View>
    {/* Botones en su propia fila: al lado dejaban el nombre sin espacio. */}
    <View style={s.deviceActions}>
      {onForget && (
        <Pressable
          style={[s.deviceBtn, s.deviceForgetBtn, ocupado && { opacity: 0.5 }]}
          onPress={() => onForget(device)}
          disabled={ocupado}
        >
          <Text style={s.deviceForgetText}>Olvidar</Text>
        </Pressable>
      )}
      <Pressable
        style={[s.deviceBtn, s.deviceConnectBtn, ocupado && { opacity: 0.5 }]}
        onPress={() => onConnect(device)}
        disabled={ocupado}
      >
        <Text style={s.deviceConnectText}>Vincular</Text>
      </Pressable>
    </View>
  </View>
);

// ─────────────────────────────────────────────────────────────────────────────
//  Pantalla principal
// ─────────────────────────────────────────────────────────────────────────────
const Impresoras = () => {
  const [puntos, setPuntos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);

  // Modal Bluetooth
  const [modalBT, setModalBT] = useState(false);
  const [escaneando, setEscaneando] = useState(false);
  const [pairedDevices, setPairedDevices] = useState([]);
  const [foundDevices, setFoundDevices] = useState([]);
  const [conectando, setConectando] = useState(false);
  const [olvidando, setOlvidando] = useState(false);
  const [yaBusco, setYaBusco] = useState(false);
  const [enviandoPruebaId, setEnviandoPruebaId] = useState(null);
  const puntoSeleccionadoRef = useRef(null);

  const enviarPrueba = async (punto) => {
    if (!punto?.ID_IMPRESORA || enviandoPruebaId) return;

    setEnviandoPruebaId(punto.ID);
    const impresion = await imprimirPrueba(punto);
    setEnviandoPruebaId(null);
    if (impresion.ok) return;

    mostrarAviso({
      type: "danger",
      title: `No se pudo imprimir en "${punto.NOMBRE}"`,
      message: impresion.mensaje,
    });
  };

  const cargarPuntosDesdeApi = useCallback(async () => {
    const hayInternet = await verificarConexionInternet();
    if (!hayInternet) return false;

    try {
      await integracionPantallaDeCarga.general();
      return true;
    } catch (e) {
      console.warn(
        "[Impresoras] No se pudieron actualizar puntos desde API:",
        e,
      );
      return false;
    }
  }, []);

  // ── Carga inicial ────────────────────────────────────────────────────────
  const cargarPuntos = useCallback(
    async ({ mostrarLoader = true } = {}) => {
      try {
        if (mostrarLoader) setCargando(true);

        await initializeSchema();
        let data = await Database.getPuntosImpresion();

        if (data.length === 0) {
          const sincronizado = await cargarPuntosDesdeApi();
          if (sincronizado) {
            data = await Database.getPuntosImpresion();
          }
        }

        if (data.length === 0) {
          const idSucursal = await Database.getSucursalId();
          await Database.asegurarPuntoCaja(idSucursal);
          data = await Database.getPuntosImpresion();
        }

        setPuntos(data);
      } catch (e) {
        console.error("[Impresoras] Error cargando puntos:", e);
        mostrarAviso({
          type: "danger",
          title: "Error",
          message: "No se pudieron cargar los puntos de impresión.",
        });
      } finally {
        if (mostrarLoader) setCargando(false);
      }
    },
    [cargarPuntosDesdeApi],
  );

  useEffect(() => {
    cargarPuntos();
  }, [cargarPuntos]);

  const onRefresh = useCallback(async () => {
    setRefrescando(true);
    try {
      await cargarPuntosDesdeApi();
      await cargarPuntos({ mostrarLoader: false });
    } finally {
      setRefrescando(false);
    }
  }, [cargarPuntos, cargarPuntosDesdeApi]);

  // ── Abrir modal: cargar dispositivos emparejados (rápido, sin scan) ──────
  const handleVincular = async (punto) => {
    if (Platform.OS !== "android") {
      mostrarAviso({
        type: "warning",
        title: "No disponible",
        message: "La vinculación Bluetooth solo está disponible en Android.",
      });
      return;
    }

    puntoSeleccionadoRef.current = punto;
    setModalBT(true);
    setFoundDevices([]);
    setPairedDevices([]);
    setYaBusco(false);
    try {
      setPairedDevices(await listarEmparejadas());
    } catch (e) {
      mostrarAviso({ type: "warning", title: "Bluetooth", message: e.message });
    }
  };

  // Refresca las emparejadas y busca impresoras cercanas (unos 12 segundos).
  const buscarImpresoras = async () => {
    setEscaneando(true);
    setFoundDevices([]);
    try {
      setPairedDevices(await listarEmparejadas());
      setFoundDevices(await buscarCercanas());
      setYaBusco(true);
    } catch (e) {
      mostrarAviso({ type: "warning", title: "Bluetooth", message: e.message });
    } finally {
      setEscaneando(false);
    }
  };

  // ── Conectar y guardar ────────────────────────────────────────────────────
  const handleConectar = async (device) => {
    if (!puntoSeleccionadoRef.current) return;
    setConectando(true);
    if (foundDevices.includes(device)) {
      try {
        await emparejar(device.address);
      } catch (e) {
        setConectando(false);
        mostrarAviso({ type: "warning", title: "No se pudo vincular", message: e.message });
        return;
      }
    }
    try {
      await Database.vincularImpresora(
        puntoSeleccionadoRef.current.ID,
        device.address,
      );
    } catch (e) {
      console.error("[Impresoras] vincularImpresora falló:", e);
      mostrarAviso({
        type: "danger",
        title: "Error",
        message: "No se pudo guardar la vinculación.",
      });
      setConectando(false);
      return;
    }

    const punto = puntoSeleccionadoRef.current;
    const nombrePunto = punto.NOMBRE;
    const nombreDispositivo = device.name || device.address;
    setModalBT(false);
    setEnviandoPruebaId(punto.ID);
    await cargarPuntos({ mostrarLoader: false }).catch(() => {});

    // El ticket de prueba dice a qué punto de impresión quedó asignada.
    const impresion = await imprimirPrueba({
      ...punto,
      ID_IMPRESORA: device.address,
    });
    setEnviandoPruebaId(null);
    setConectando(false);

    if (impresion.ok) {
      mostrarAviso({
        type: "info",
        title: "Vinculada",
        message: `Impresora "${nombreDispositivo}" vinculada a "${nombrePunto}". En el papel salió el nombre del punto.`,
      });
      return;
    }

    mostrarAviso({
      type: "warning",
      title: "Vinculada",
      message: `Se guardó "${nombreDispositivo}" en "${nombrePunto}", pero no se pudo imprimir la prueba. ${impresion.mensaje}`,
    });
  };

  // ── Olvidar: la quita de Android y de los puntos que la usaban ────────────
  const puntosDe = (device) =>
    puntos
      .filter((p) => String(p.ID_IMPRESORA ?? "").toUpperCase() === device.address)
      .map((p) => p.NOMBRE);

  const handleOlvidar = async (device) => {
    const enUso = puntosDe(device);
    const ok = await confirmarAviso({
      type: "danger",
      title: "Olvidar impresora",
      message:
        `"${device.name || device.address}" se quitará del Bluetooth de este dispositivo.` +
        (enUso.length ? ` ${enUso.join(", ")} se quedará sin impresora.` : "") +
        " Para volver a usarla tendrás que buscarla y vincularla de nuevo.",
      confirmText: "Olvidar",
      cancelText: "Cancelar",
    });
    if (!ok) return;

    setOlvidando(true);
    try {
      await olvidar(device.address);
      await Database.quitarImpresora(device.address);
      // No se busca aquí: así se pueden olvidar varias seguidas.
      setPairedDevices((lista) => lista.filter((d) => d.address !== device.address));
      await cargarPuntos({ mostrarLoader: false });
    } catch (e) {
      mostrarAviso({ type: "warning", title: "No se pudo olvidar", message: e.message });
    } finally {
      setOlvidando(false);
    }
  };

  // ── Desvincular ──────────────────────────────────────────────────────────
  const handleDesvincular = async (punto) => {
    const ok = await confirmarAviso({
      type: "danger",
      title: "Desvincular impresora",
      message: `¿Desvincular la impresora de "${punto.NOMBRE}"?`,
      confirmText: "Desvincular",
      cancelText: "Cancelar",
    });
    if (!ok) return;
    try {
      await Database.desvincularImpresora(punto.ID);
      await cargarPuntos();
    } catch {
      mostrarAviso({
        type: "danger",
        title: "Error",
        message: "No se pudo desvincular la impresora.",
      });
    }
  };

  // ── Renderizado ──────────────────────────────────────────────────────────
  const ocupado = conectando || olvidando || escaneando;
  const sinImpresoras = pairedDevices.length + foundDevices.length === 0;

  return (
    <SafeAreaView
      edges={["bottom"]}
      style={{ flex: 1, backgroundColor: tema.background }}
    >
      {/* ── Header ──────────────────────────────────────────────────── */}
      <HeaderBar style={s.header}>
        <RecoverButton />
        <Text style={s.headerTitle}>Impresoras</Text>
        <Pressable
          onPress={() => cargarPuntos()}
          style={{
            width: normalize(40),
            height: normalize(40),
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name="refresh" size={normalize(20)} color="#4F5FE0" />
        </Pressable>
      </HeaderBar>

      {/* ── Lista de puntos de impresión ─────────────────────────────── */}
      {cargando ? (
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: gb.gray50,
          }}
        >
          <ActivityIndicator size="large" color={gb.blue550} />
        </View>
      ) : (
        <FlatList
          data={puntos}
          keyExtractor={(item) => String(item.ID)}
          numColumns={listColumns}
          key={`impresoras-${listColumns}`}
          columnWrapperStyle={
            listColumns > 1
              ? {
                  gap: normalize(12),
                  alignItems: "stretch",
                  marginBottom: normalize(4),
                }
              : undefined
          }
          contentContainerStyle={[
            s.listContent,
            puntos.length === 0 && { flexGrow: 1 },
          ]}
          style={{ flex: 1, backgroundColor: gb.gray50 }}
          refreshControl={
            <RefreshControl
              refreshing={refrescando}
              onRefresh={onRefresh}
              colors={[gb.blue550]}
            />
          }
          renderItem={({ item }) => (
            <View
              style={listColumns > 1 ? { flex: 1, minWidth: 0 } : undefined}
            >
              <PrinterCard
                item={item}
                onVincular={handleVincular}
                onDesvincular={handleDesvincular}
                onTest={enviarPrueba}
                vinculando={conectando || enviandoPruebaId != null}
                pruebaBloqueada={enviandoPruebaId != null}
                pruebaMandada={enviandoPruebaId === item.ID}
              />
            </View>
          )}
          ListEmptyComponent={
            <View style={s.emptyContainer}>
              <Ionicons
                name="print-outline"
                size={normalize(60)}
                color={gb.gray300}
              />
              <Text style={s.emptyText}>
                No hay puntos de impresión configurados.{"\n"}
                Desliza hacia abajo para actualizar desde el servidor.
              </Text>
            </View>
          }
        />
      )}

      {/* ── Modal Bluetooth ──────────────────────────────────────────── */}
      <GeneralModal
        visible={modalBT}
        onRequestClose={() => setModalBT(false)}
        headerTitle="Vincular impresora"
        headerColorGrandien={gb.gradient_blue}
        iconCloseColor="white"
        headerColorText="white"
      >
        <View style={s.modalBody}>
          {escaneando && (
            <View style={s.scanningRow}>
              <ActivityIndicator size="small" color={gb.blue550} />
              <Text style={s.scanningText}>Buscando impresoras cercanas...</Text>
            </View>
          )}

          {!escaneando && sinImpresoras && (
            <Text style={s.noDevicesText}>
              {yaBusco
                ? "No se encontraron impresoras.\nEnciende la impresora, acércala y vuelve a buscar. Si otro teléfono o tablet la está usando, puede no aparecer."
                : "No hay impresoras emparejadas.\nEnciende la impresora y pulsa Buscar impresoras."}
            </Text>
          )}

          {pairedDevices.length > 0 && (
            <>
              <Text style={s.sectionTitle}>Emparejadas</Text>
              {pairedDevices.map((d) => (
                <DeviceItem
                  key={d.address}
                  device={d}
                  puntos={puntosDe(d)}
                  onConnect={handleConectar}
                  onForget={handleOlvidar}
                  ocupado={ocupado}
                />
              ))}
            </>
          )}

          {foundDevices.length > 0 && (
            <>
              <Text style={s.sectionTitle}>Encontradas cerca</Text>
              {foundDevices.map((d) => (
                <DeviceItem
                  key={d.address}
                  device={d}
                  onConnect={handleConectar}
                  ocupado={ocupado}
                />
              ))}
            </>
          )}

          {/* Botón re-escanear */}
          <Pressable
            style={[s.scanBtn, ocupado && { opacity: 0.6 }]}
            onPress={buscarImpresoras}
            disabled={ocupado}
          >
            <Ionicons name="search" size={normalize(16)} color="white" />
            <Text style={s.scanBtnText}>
              {escaneando ? "Buscando..." : "Buscar impresoras"}
            </Text>
          </Pressable>

        </View>
      </GeneralModal>
    </SafeAreaView>
  );
};

export default Impresoras;
