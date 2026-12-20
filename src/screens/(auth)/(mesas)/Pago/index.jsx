import { Ionicons } from "@expo/vector-icons";
import HeaderBar from "../../../../components/atoms/HeaderBar/HeaderBar";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "../../../../components/atoms/FondoSolido/FondoSolido";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Button from "../../../../components/atoms/Button/Button";
import GeneralModal from "../../../../components/atoms/GeneralModal/GeneralModal";
import RecoverButton from "../../../../components/atoms/RecoverButton/RecoverButton";
import ModalDividirCuenta from "../../../../components/Molecules/ModalDividirCuenta/ModalDividirCuenta";
import MesasNavButtons from "../../../../components/Molecules/MesasNavButtons/MesasNavButtons";
import ModalSeleccionCliente from "../../../../components/Molecules/ModalSeleccionCliente/ModalSeleccionCliente";
import ModalWarning from "../../../../components/Molecules/ModalWarning/ModalWarning";
import NipModal from "../../../../components/Molecules/NipModal/NipModal";
import PagoAdicionales from "../../../../components/Molecules/PagoAdicionales/PagoAdicionales";
import Card from "../../../../components/Molecules/Card/Card";
import PagoArticulos from "../../../../components/Molecules/PagoArticulos/PagoArticulos";
import PagoDesglose from "../../../../components/Molecules/PagoDesglose/PagoDesglose";
import PagoInfoComanda from "../../../../components/Molecules/PagoInfoComanda/PagoInfoComanda";
import PagoMetodosPago from "../../../../components/Molecules/PagoMetodosPago/PagoMetodosPago";
import PagoMontoRecibido from "../../../../components/Molecules/PagoMontoRecibido/PagoMontoRecibido";
import { setAuthHeaderTitulo } from "../../../../utils/authHeaderTitle";
import { EdicionTicketStore } from "../../../../utils/edicionTicketStore";
import { normalize } from "../../../../utils/funcionesMaquetado/responsiveWH";
import { useEdicionTicket } from "../../../../utils/useEdicionTicket";
import { sesionPuedeEntrar } from "../../../../utils/gerentePermisos";
import { verificarConexionInternet } from "../../../../utils/ConeccionAInternet/ConeccionAInternet";
import { sincronizarSiHayInternet } from "../../../../utils/http/sincronizarEnSegundoPlano";
import { autorizarSeccion } from "../../../../utils/sectionAccess";
import { mostrarAviso } from "../../../../utils/avisoModal";
import { gb } from "../../../globalStyles";
import { integracionVentas } from "../../Ventas/integracion";
import { subirVentasPendientes } from "../../../../utils/http/subirVentasPendientes";
import { integracionClientes } from "../../Clientes/integracion";
import ConfiguracionesDatabase from "../../Configuraciones/database";
import Database from "./database";
import { s } from "./styles";
import { color as tema } from "../../../../utils/theme";
import { imprimirCuenta } from "../../../../utils/impresion";
import {
  clienteDePedido,
  mesaDePedido,
  notaDeVenta,
  pedidoDeComanda,
} from "../../../../utils/digitalOrders/comandaPedido";
import PedidoEnLineaDatabase from "../../PedidoEnLinea/database";
import { cancelarPedido, completarPedido } from "../../PedidoEnLinea/flujo";
import { integracionPedidosEnLinea } from "../../PedidoEnLinea/integracion";

// Cobro de una mesa (`id_mesa`) o de un pedido en línea (`id_comanda`).
const Pago = () => {
  const { id_mesa: idMesa, id_comanda: idComandaPedido } =
    useLocalSearchParams();
  const esPedido = !!idComandaPedido;
  const [mesa, setMesa] = useState(null);
  const [cliente, setCliente] = useState(null);
  const [clientes, setClientes] = useState([]);
  const [formatosPago, setFormatosPago] = useState([]);
  const [configuraciones, setConfiguraciones] = useState([]);
  const [openModalCliente, setOpenModalCliente] = useState(false);
  const [openModalDividir, setOpenModalDividir] = useState(false);
  const [openNipFinalizar, setOpenNipFinalizar] = useState(false);
  const scrollRef = useRef(null);
  const [filasGuardadas, setFilasGuardadas] = useState([]);
  const [buscadorCliente, setBuscadorCliente] = useState("");
  const [comanda, setComanda] = useState(null);
  const [articulosComanda, setArticulosComanda] = useState([]);
  const [nota, setNota] = useState("");
  const notaDebounceRef = useRef(null);
  const [metodoPagoId, setMetodoPagoId] = useState(null);
  const [impuestosPct, setImpuestosPct] = useState("0");
  const [desglosarImpuestos, setDesglosarImpuestos] = useState(false);
  const [propina, setPropina] = useState("0");
  const [propinaEsPct, setPropinaEsPct] = useState(true);
  const [descuento, setDescuento] = useState("0");
  const [descuentoEsPct, setDescuentoEsPct] = useState(true);
  const [costoEnvio, setCostoEnvio] = useState("0");
  const [costoEnvioEsPct, setCostoEnvioEsPct] = useState(false);
  const [montoRecibido, setMontoRecibido] = useState("");
  const [imprimiendo, setImprimiendo] = useState(false);
  const [cuentaImpresa, setCuentaImpresa] = useState(false);
  const [openNipEditarModal, setOpenNipEditarModal] = useState(false);
  const [openNipDescuento, setOpenNipDescuento] = useState(false);
  const [articuloAEliminar, setArticuloAEliminar] = useState(null);
  const [openNipEliminar, setOpenNipEliminar] = useState(false);
  const [openNipCancelarModal, setOpenNipCancelarModal] = useState(false);
  const [openConfirmCancelar, setOpenConfirmCancelar] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [mostrarCajaCerrada, setMostrarCajaCerrada] = useState(false);
  const [finalizando, setFinalizando] = useState(false);
  const router = useRouter();
  const pedido = useMemo(() => pedidoDeComanda(comanda), [comanda]);
  const campoDescuentoAbierto = useRef(false);
  const accionDescuentoRef = useRef(null);

  const {
    puedeEditar,
    requiereNipEdicion,
    notaDesbloqueada,
    modalNipEdicion,
    cerrarNipEdicion,
    solicitarEdicion,
    editarCampo,
    enfocarCampo,
    cerrarCampo,
    confirmarNipEdicion,
  } = useEdicionTicket(configuraciones);

  // Impuestos y desglose: no piden NIP aunque el modo restrictivo esté
  // activo (es un dato fiscal, no un descuento). Solo se valida el permiso
  // del gerente en sesión.
  const aplicarAdicional = async (accion) => {
    if (cuentaImpresa) return;

    const permitido = await sesionPuedeEntrar({ keywords: ["sales"] });
    if (!permitido) {
      mostrarAviso({
        type: "warning",
        title: "Sin permiso",
        message: "No tiene permisos para modificar el adicional de pago.",
      });
      return;
    }
    accion();
  };

  const aplicarDescuento = (accion, { campo = false } = {}) => {
    if (cuentaImpresa) return;
    if (campo && campoDescuentoAbierto.current) {
      accion();
      return;
    }
    accionDescuentoRef.current = () => {
      if (campo) campoDescuentoAbierto.current = true;
      accion();
    };
    setOpenNipDescuento(true);
  };

  const cerrarAdicional = () => {
    campoDescuentoAbierto.current = false;
  };

  const desbloquearComanda = async () => {
    if (!comanda?.ID) return;
    await Database.setComandaAbierta(comanda.ID);
    await AsyncStorage.multiRemove([
      `pago_monto_${comanda.ID}`,
      `pago_metodo_${comanda.ID}`,
    ]);
    setCuentaImpresa(false);
    setComanda((prev) => (prev ? { ...prev, ESTATUS: 0 } : prev));
  };

  const solicitarCancelarCuenta = () => {
    if (cancelando || !comanda?.ID) return;
    setOpenConfirmCancelar(true);
  };

  const salir = () => {
    if (esPedido) router.dismissTo("/PedidoEnLinea");
    else router.replace("/Inicio");
  };

  const guardarNotaDeVenta = async () => {
    if (notaDebounceRef.current) clearTimeout(notaDebounceRef.current);
    await Database.actualizarNota(comanda.ID, notaDeVenta(pedido, nota));
  };

  const confirmarCancelarCuenta = async () => {
    if (cancelando || !comanda?.ID) return;
    setCancelando(true);
    setOpenNipCancelarModal(false);
    setOpenConfirmCancelar(false);
    try {
      if (pedido) {
        await cancelarPedido(pedido.id);
        await guardarNotaDeVenta();
      }
      await Database.cancelarComanda(comanda.ID);
      subirVentasPendientes(); // la cancelación también sube sola si hay internet
      await AsyncStorage.multiRemove([
        `pago_monto_${comanda.ID}`,
        `pago_metodo_${comanda.ID}`,
      ]);
      salir();
    } catch (e) {
      console.error("Error cancelando cuenta:", e);
      mostrarAviso({
        type: "danger",
        title: "Error",
        message:
          (esPedido && e?.message) ||
          "No se pudo cancelar la cuenta. Intenta de nuevo.",
      });
      setCancelando(false);
    }
  };

  const sameMetodoId = (a, b) =>
    a != null && b != null && Number(a) === Number(b);

  const persistirCobro = async (idComanda, metodoId, monto) => {
    if (!idComanda) return;
    const ops = [];
    if (metodoId != null) {
      ops.push([`pago_metodo_${idComanda}`, String(metodoId)]);
    }
    if (monto != null) {
      ops.push([`pago_monto_${idComanda}`, String(monto)]);
    }
    if (ops.length) await AsyncStorage.multiSet(ops);
  };

  const obtenerCamposDefault = async () => {
    await ConfiguracionesDatabase.runMigraciones();
    let comandaData = null;
    if (esPedido) {
      comandaData = await Database.getComanda(Number(idComandaPedido));
    } else if (idMesa) {
      comandaData = await Database.getComandaActivaPorMesa(idMesa);
    }
    const pedidoData = pedidoDeComanda(comandaData);
    const mesaDb = pedidoData
      ? mesaDePedido(pedidoData)
      : await Database.getMesa(idMesa ?? "");
    let clienteDb = clienteDePedido(pedidoData);
    if (!pedidoData && comandaData?.ID_CLIENTE) {
      clienteDb = await Database.getCliente(comandaData.ID_CLIENTE);
    }
    const formatosPagoDb = await Database.getFormatosPago();
    const configuracionesDb = await Database.getConfiguraciones();
    const clientesDb = await Database.getClientes();

    setMesa(mesaDb);
    setComanda(comandaData);
    setCliente(clienteDb);
    setFormatosPago(formatosPagoDb);
    setConfiguraciones(configuracionesDb);
    setClientes(clientesDb);

    // Adicional de pago: inicia con los valores de Configuraciones → Finanzas
    // (costo de envío, impuestos y descuento predeterminados). El usuario
    // puede cambiarlos en esta pantalla. La propina siempre inicia en 0.
    let metodoInicial = configuracionesDb?.ID_FORMATO_PAGO ?? null;
    const num = (v) => {
      const n = parseFloat(v);
      return Number.isFinite(n) && n > 0 ? n : 0;
    };
    const impuestosCfg = num(configuracionesDb?.IMPUESTOS);
    // La pantalla de pago maneja impuestos solo en porcentaje.
    const impuestosEnPct = Number(configuracionesDb?.IMPUESTOS_ES_PCT ?? 1) === 1;
    setImpuestosPct(impuestosEnPct ? String(impuestosCfg) : "0");
    setDesglosarImpuestos(impuestosEnPct && impuestosCfg > 0);
    setPropina("0");
    setPropinaEsPct(true);
    setDescuento(String(num(configuracionesDb?.DESCUENTOS)));
    setDescuentoEsPct(Number(configuracionesDb?.DESCUENTOS_ES_PCT ?? 0) === 1);
    setCostoEnvio(String(num(configuracionesDb?.COSTO_ENVIO)));
    setCostoEnvioEsPct(Number(configuracionesDb?.COSTO_ENVIO_ES_PCT ?? 0) === 1);

    // Pedido en línea: se cobra el total que vio el cliente en el menú
    // digital, sin los adicionales de Configuraciones.
    if (pedidoData) {
      setImpuestosPct("0");
      setDesglosarImpuestos(false);
      setDescuento("0");
      setCostoEnvio(String(num(pedidoData.shippingCost)));
      setCostoEnvioEsPct(false);
      const elegido = formatosPagoDb.find(
        (f) => f.UUID && f.UUID === pedidoData.paymentMethodId,
      );
      metodoInicial = elegido?.ID ?? metodoInicial;
    }

    // Restaurar estado de bloqueo si la comanda ya fue impresa
    const yaImpresa = comandaData?.ESTATUS === 4;
    setCuentaImpresa(yaImpresa);
    if (comandaData?.ID) {
      const [metodoGuardado, montoGuardado] = await AsyncStorage.multiGet([
        `pago_metodo_${comandaData.ID}`,
        `pago_monto_${comandaData.ID}`,
      ]);
      if (metodoGuardado?.[1] != null && metodoGuardado[1] !== "") {
        metodoInicial = Number(metodoGuardado[1]);
      }
      if (yaImpresa && montoGuardado?.[1]) {
        setMontoRecibido(montoGuardado[1]);
      }
    }

    const metodoExiste = formatosPagoDb.some((f) =>
      sameMetodoId(f.ID, metodoInicial),
    );
    setMetodoPagoId(metodoExiste ? Number(metodoInicial) : null);

    if (comandaData?.ID) {
      const arts = await Database.getArticulosComanda(comandaData.ID);
      setArticulosComanda(arts);
      setNota(comandaData.NOTA ?? "");

      const pagoDividido = await Database.getPagoCuentaDividida(comandaData.ID);
      setFilasGuardadas(pagoDividido ?? []);
    }
  };

  useFocusEffect(
    useCallback(() => {
      setAuthHeaderTitulo("Pagar");
      const cargar = async () => {
        try {
          await obtenerCamposDefault();
        } catch (error) {
          console.error("Error cargando pago:", error);
        }
      };

      cargar();
    }, [idMesa, idComandaPedido]),
  );

  const articulos = articulosComanda;
  const subtotal = articulos.reduce((sum, r) => sum + (r.TOTAL ?? 0), 0);
  const montoImpuestos = desglosarImpuestos
    ? (subtotal * (parseFloat(impuestosPct) || 0)) / 100
    : 0;
  const montoDescuento = descuentoEsPct
    ? (subtotal * (parseFloat(descuento) || 0)) / 100
    : parseFloat(descuento) || 0;
  const montoPropina = propinaEsPct
    ? (subtotal * (parseFloat(propina) || 0)) / 100
    : parseFloat(propina) || 0;
  const montoCostoEnvio = costoEnvioEsPct
    ? (subtotal * (parseFloat(costoEnvio) || 0)) / 100
    : parseFloat(costoEnvio) || 0;
  const total =
    subtotal + montoImpuestos - montoDescuento + montoPropina + montoCostoEnvio;
  const cambio = Math.max(0, (parseFloat(montoRecibido) || 0) - total);
  const metodoPagoSeleccionado = formatosPago.find((formato) =>
    sameMetodoId(formato.ID, metodoPagoId),
  );
  const tieneMetodoPago = !!metodoPagoSeleccionado;
  const esEfectivo = /efectivo/i.test(
    String(metodoPagoSeleccionado?.NOMBRE ?? ""),
  );
  const canPrint = tieneMetodoPago && total > 0;

  const comandaPayload = comanda
    ? {
        comanda,
        articulos: articulosComanda,
        totalComanda: subtotal,
      }
    : null;

  const irClientes = () => {
    setAuthHeaderTitulo("Clientes");
    setOpenModalCliente(true);
  };

  const ejecutarImpresion = async () => {
    if (!comanda || !tieneMetodoPago) return;
    setImprimiendo(true);
    try {
      const metodoPagoNombre =
        formatosPago.find((f) => f.ID === metodoPagoId)?.NOMBRE ?? "-";
      const impresion = await imprimirCuenta({
        comanda: { ...comanda, NOTA: nota },
        articulos: articulosComanda,
        mesa,
        cliente,
        totales: {
          subtotal,
          impuestos: montoImpuestos,
          descuento: montoDescuento,
          propina: montoPropina,
          costoEnvio: montoCostoEnvio,
          total,
          montoRecibido: parseFloat(montoRecibido) || 0,
          cambio,
        },
        metodoPago: metodoPagoNombre,
        pagoDividido: filasGuardadas,
        formatosPago,
      });

      await Database.setComandaImpresa(comanda.ID);
      await persistirCobro(comanda.ID, metodoPagoId, montoRecibido);
      setCuentaImpresa(true);
      setComanda((prev) => (prev ? { ...prev, ESTATUS: 4 } : prev));

      if (!impresion.ok) {
        mostrarAviso({
          type: "warning",
          title: "No se pudo imprimir",
          message: `${impresion.mensaje}\n\nPuedes continuar y finalizar la venta.`,
        });
      }
    } catch (e) {
      console.warn("Error inesperado al imprimir cuenta:", e?.message ?? e);
      try {
        await Database.setComandaImpresa(comanda.ID);
        await persistirCobro(comanda.ID, metodoPagoId, montoRecibido);
        setCuentaImpresa(true);
        setComanda((prev) => (prev ? { ...prev, ESTATUS: 4 } : prev));
        mostrarAviso({
          type: "warning",
          title: "No se pudo imprimir",
          message:
            "Ocurrió un problema al imprimir la cuenta, pero puedes continuar y finalizar la venta.",
        });
      } catch (errorGuardado) {
        console.error("Error guardando estado de cuenta:", errorGuardado);
        mostrarAviso({
          type: "danger",
          title: "Error",
          message:
            "No se pudo guardar el estado de la cuenta. Intenta nuevamente.",
        });
      }
    } finally {
      setImprimiendo(false);
    }
  };

  /** Evita cobrar dos veces un pedido que reciben varias tablets. */
  const seAtendioEnOtroDispositivo = async () => {
    if (!(await verificarConexionInternet())) return false;
    const actual = await integracionPedidosEnLinea
      .detalle(pedido.id)
      .catch(() => null);
    if (!["completed", "cancelled"].includes(actual?.status)) return false;

    await PedidoEnLineaDatabase.descartarComanda(comanda.ID);
    mostrarAviso({
      type: "warning",
      title: "Pedido ya atendido",
      message:
        actual.status === "completed"
          ? "Este pedido ya se cobró en otro dispositivo."
          : "Este pedido se canceló en otro dispositivo.",
    });
    salir();
    return true;
  };

  const finalizarVenta = async () => {
    if (!comanda?.ID || finalizando) return;
    if (!tieneMetodoPago) {
      mostrarAviso({
        type: "warning",
        title: "Método de pago",
        message: "Selecciona un método de pago para finalizar la venta.",
      });
      return;
    }
    const comandaId = comanda.ID;
    setFinalizando(true);
    try {
      if (pedido && (await seAtendioEnOtroDispositivo())) return;
      const metodoPagoNombre = metodoPagoSeleccionado?.NOMBRE ?? null;
      const montoCobrado =
        Number(montoRecibido) > 0 ? Number(montoRecibido) : total;
      const resultado = await Database.finalizarComanda(comandaId, {
        formatoPago: metodoPagoNombre,
        subtotal,
        descuento: montoDescuento,
        propina: montoPropina,
        costoEnvio: montoCostoEnvio,
        impuestos: montoImpuestos,
        total,
        montoRecibido: montoCobrado,
        idMetodoPago: metodoPagoId,
      });
      if (resultado?.code === "CAJA_CERRADA") {
        setMostrarCajaCerrada(true);
        return;
      }
      await AsyncStorage.multiRemove([
        `pago_monto_${comandaId}`,
        `pago_metodo_${comandaId}`,
      ]);
      EdicionTicketStore.clear();
      if (pedido) {
        await guardarNotaDeVenta();
        // Sin internet se completa al volver a abrir Pedidos en línea.
        completarPedido(pedido.id).catch((e) =>
          console.warn("Pedido sin completar en el servidor:", e?.message),
        );
      }

      // Con internet se sube en segundo plano; sin internet queda pendiente
      // y se sube sola al volver la conexión (subirVentasPendientes).
      sincronizarSiHayInternet(
        () =>
          integracionVentas.sincronizarVentas([comandaId], {
            devolverVentas: false,
          }),
        {
          modulo: "ventas",
          titulo: "Sincronización",
          mensajeFallo:
            "La venta se guardó, pero no se pudo conectar con el servidor. Se subirá sola en cuanto haya conexión.",
        },
      );

      salir();
    } catch (e) {
      console.error("Error finalizando venta:", e);
      mostrarAviso({
        type: "danger",
        title: "Error",
        message:
          "No se pudo finalizar la venta. Verifica que la caja esté abierta e intenta de nuevo.",
      });
    } finally {
      setFinalizando(false);
    }
  };

  const nipFinalizarActivo =
    Number(configuraciones?.NIP_FINALIZAR_TICKET ?? 1) === 1;

  const solicitarFinalizarVenta = () => {
    if (!tieneMetodoPago) {
      mostrarAviso({
        type: "warning",
        title: "Método de pago",
        message: "Selecciona un método de pago para finalizar la venta.",
      });
      return;
    }
    if (finalizando) return;
    if (nipFinalizarActivo) {
      setOpenNipFinalizar(true);
      return;
    }
    finalizarVenta();
  };

  const irAbrirCajaDesdePago = () => {
    setMostrarCajaCerrada(false);
    autorizarSeccion("caja");
    setAuthHeaderTitulo("Caja");
    router.push({
      pathname: "/Caja",
      params: {
        returnTo: "Pago",
        id_mesa: idMesa ? String(idMesa) : "",
        id_comanda: idComandaPedido ? String(idComandaPedido) : "",
        abrir: "1",
      },
    });
  };

  const handleImprimirCuenta = () => {
    if (imprimiendo || !canPrint) return;
    ejecutarImpresion();
  };

  const cambiarCantidad = (renglon, nuevaCantidad) => {
    const cantidadActual = Number(renglon.CANTIDAD) || 0;
    const cantidadNueva = Number(nuevaCantidad) || 0;
    if (cantidadNueva < 1 || cantidadNueva === cantidadActual) return;

    solicitarEdicion(async () => {
      try {
        const tipo =
          cantidadNueva > cantidadActual
            ? "INCREMENTAR_ARTICULO"
            : "DISMINUIR_ARTICULO";
        const costoComps = (renglon.complementos ?? []).reduce(
          (acc, c) =>
            acc +
            Number(
              c.TOTAL ??
                (c.CANTIDAD ?? 0) *
                  (c.PRECIO_VENTA ??
                    c.COMP_PRECIO ??
                    c.complemento?.PRECIO ??
                    0),
            ),
          0,
        );
        const descGuardado = Number(renglon.DESCUENTO);
        const subtotalAnterior =
          Number(renglon.SUBTOTAL) ||
          cantidadActual * (renglon.PRECIO_VENTA ?? 0);
        const descuento =
          Number.isFinite(descGuardado) && descGuardado > 0
            ? descGuardado
            : Math.max(
                0,
                subtotalAnterior + costoComps - (Number(renglon.TOTAL) || 0),
              );
        const nuevoSubtotal = cantidadNueva * (renglon.PRECIO_VENTA ?? 0);
        const nuevoTotal = Math.max(0, nuevoSubtotal - descuento + costoComps);

        await Database.actualizarCantidadArticulo(
          renglon.ID,
          cantidadNueva,
          renglon.PRECIO_VENTA,
          {
            subtotal: nuevoSubtotal,
            total: nuevoTotal,
            descuento,
          },
        );
        await Database.registrarMovimiento(
          renglon.ID_COMANDA,
          renglon.ID_ARTICULO,
          tipo,
        );
        setArticulosComanda((prev) =>
          prev.map((a) =>
            a.ID === renglon.ID
              ? {
                  ...a,
                  CANTIDAD: cantidadNueva,
                  SUBTOTAL: nuevoSubtotal,
                  TOTAL: nuevoTotal,
                  DESCUENTO: descuento,
                }
              : a,
          ),
        );
      } catch (error) {
        console.error("Error actualizando cantidad:", error);
      }
    });
  };

  const pedirNipEliminacion =
    Number(configuraciones?.MODO_RESTRICTIVO) === 1 ||
    Number(configuraciones?.HABILITAR_EDICION_TICKET) === 0;

  const eliminarArticulo = (renglon) => {
    setArticuloAEliminar(renglon);
  };

  const confirmarEliminarArticulo = async () => {
    const renglon = articuloAEliminar;
    if (!renglon) return;
    try {
      await Database.registrarMovimiento(
        renglon.ID_COMANDA,
        renglon.ID_ARTICULO,
        "ELIMINACION_ARTICULO",
      );
      await Database.eliminarArticulo(renglon.ID);
      setArticulosComanda((prev) => prev.filter((a) => a.ID !== renglon.ID));
    } catch (error) {
      console.error("Error eliminando artículo:", error);
    } finally {
      setArticuloAEliminar(null);
      setOpenNipEliminar(false);
    }
  };

  const cambiarNota = (texto) => {
    if (cuentaImpresa) return;
    editarCampo(() => {
      setNota(texto);
      if (notaDebounceRef.current) clearTimeout(notaDebounceRef.current);
      notaDebounceRef.current = setTimeout(async () => {
        if (!comanda?.ID) return;
        try {
          await Database.actualizarNota(comanda.ID, texto);
        } catch (error) {
          console.error("Error guardando nota:", error);
        }
      }, 600);
    });
  };

  const parseFechaUtc = (fechaStr) => {
    if (!fechaStr) return null;
    const raw = String(fechaStr).trim();
    const normalizada = raw.includes("T") ? raw : raw.replace(" ", "T");
    const sinZona = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(
      normalizada,
    );
    const iso = sinZona ? `${normalizada}Z` : normalizada;
    const fecha = new Date(iso);
    return Number.isNaN(fecha.getTime()) ? null : fecha;
  };

  const formatearFecha = (fechaStr) => {
    if (!fechaStr) return { fecha: "—", hora: "—" };
    const fechaObj = parseFechaUtc(fechaStr);
    if (!fechaObj) {
      const [fechaRaw, horaRaw] = String(fechaStr).split(" ");
      return { fecha: fechaRaw ?? "—", hora: horaRaw?.slice(0, 5) ?? "—" };
    }

    const partes = {};
    // Hora del dispositivo (igual que Menú y Comanda): no forzar CDMX,
    // las sucursales pueden estar en otra zona (Tijuana, Cancún…).
    for (const parte of new Intl.DateTimeFormat("es-MX", {
      year: "2-digit",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(fechaObj)) {
      if (parte.type !== "literal") partes[parte.type] = parte.value;
    }

    return {
      fecha: `${partes.day}/${partes.month}/${partes.year}`,
      hora: `${partes.hour}:${partes.minute}`,
    };
  };

  const { fecha, hora } = formatearFecha(comanda?.FECHA);

  return (
    <SafeAreaView edges={["bottom"]} style={s.root}>
      {/* ── HEADER ────────────────────────────────────────── */}
      <HeaderBar style={s.header}>
        <RecoverButton />
        <View style={s.headerCenter}>
          <Text style={s.headerMesa} numberOfLines={1}>
            {mesa?.NOMBRE ?? (esPedido ? "Pedido en línea" : "Mesa")}
          </Text>
          <Text style={s.headerSub} numberOfLines={1}>
            {mesa?.ENTREGA ? `${mesa.ENTREGA} · ` : ""}Folio #{comanda?.FICHA == 0 ? 0 : comanda?.FICHA} · {fecha} {hora}
          </Text>
        </View>
        <Button
          style={s.btnCancelar}
          styleContainer={s.btnCancelarContainer}
          onPress={solicitarCancelarCuenta}
          disabled={cancelando || !comanda?.ID}
        >
          <Ionicons
            name="trash-outline"
            size={normalize(18)}
            color={tema.danger}
          />
        </Button>
      </HeaderBar>

      {!cuentaImpresa && requiereNipEdicion && !puedeEditar && (
        <View
          style={{
            backgroundColor: gb.red100 ?? "#FDECEC",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: normalize(14),
            paddingVertical: normalize(8),
            gap: normalize(8),
          }}
        >
          <View
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              gap: normalize(8),
            }}
          >
            <Ionicons
              name="lock-closed-outline"
              size={normalize(16)}
              color={gb.red600}
            />
            <Text
              style={{
                flex: 1,
                fontSize: normalize(12),
                color: gb.red600,
                fontWeight: "600",
              }}
            >
              Cada cambio de la comanda pide NIP
            </Text>
          </View>
        </View>
      )}

      {/* ── SCROLL PRINCIPAL ──────────────────────────────── */}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          ref={scrollRef}
          style={s.scroll}
          contentContainerStyle={s.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <PagoInfoComanda
            mesa={mesa}
            comanda={comanda}
            cliente={cliente}
            fecha={fecha}
            hora={hora}
            onAbrirModalCliente={() => setOpenModalCliente(true)}
            onQuitarCliente={() => {}}
            disabled={false}
          />
          <PagoArticulos
            articulos={articulos}
            soloLectura={esPedido}
            onCambiarCantidad={cuentaImpresa ? undefined : cambiarCantidad}
            onEliminarArticulo={cuentaImpresa ? undefined : eliminarArticulo}
            disabled={cuentaImpresa}
          />

          <PagoMetodosPago
            formatosPago={formatosPago}
            metodoPagoId={metodoPagoId}
            onSeleccionar={(id) => {
              setMetodoPagoId(id);
              const metodo = formatosPago.find((f) => sameMetodoId(f.ID, id));
              if (!/efectivo/i.test(String(metodo?.NOMBRE ?? ""))) {
                setMontoRecibido("");
              }
              if (comanda?.ID && id != null) {
                persistirCobro(comanda.ID, id, montoRecibido);
              }
            }}
            disabled={false}
          />
          <PagoAdicionales
            impuestosPct={impuestosPct}
            onImpuestosChange={
              cuentaImpresa
                ? undefined
                : (v) =>
                    aplicarAdicional(() => setImpuestosPct(v))
            }
            desglosarImpuestos={desglosarImpuestos}
            onToggleDesglosar={
              cuentaImpresa
                ? undefined
                : () =>
                    aplicarAdicional(() =>
                      setDesglosarImpuestos((prev) => !prev),
                    )
            }
            propina={propina}
            propinaEsPct={propinaEsPct}
            onPropinaChange={cuentaImpresa ? undefined : setPropina}
            onPropinaToggle={cuentaImpresa ? undefined : setPropinaEsPct}
            descuento={descuento}
            descuentoEsPct={descuentoEsPct}
            onDescuentoChange={
              cuentaImpresa
                ? undefined
                : (v) =>
                    aplicarDescuento(
                      () => {
                        if (descuentoEsPct) {
                          const n = parseFloat(
                            String(v).replace(/[^0-9.]/g, ""),
                          );
                          if (!isNaN(n) && n > 100) {
                            setDescuento("100");
                            return;
                          }
                        }
                        setDescuento(v);
                      },
                      { campo: true },
                    )
            }
            onDescuentoToggle={
              cuentaImpresa
                ? undefined
                : (esPct) => aplicarDescuento(() => setDescuentoEsPct(esPct))
            }
            costoEnvio={costoEnvio}
            costoEnvioEsPct={costoEnvioEsPct}
            onCostoEnvioChange={cuentaImpresa ? undefined : setCostoEnvio}
            onCostoEnvioToggle={cuentaImpresa ? undefined : setCostoEnvioEsPct}
            disabled={cuentaImpresa}
            onCerrarCampo={cerrarAdicional}
          />
          <PagoDesglose
            subtotal={subtotal}
            impuestosPct={impuestosPct}
            montoImpuestos={montoImpuestos}
            descuento={descuento}
            descuentoEsPct={descuentoEsPct}
            montoDescuento={montoDescuento}
            propina={propina}
            propinaEsPct={propinaEsPct}
            montoPropina={montoPropina}
            costoEnvio={costoEnvio}
            costoEnvioEsPct={costoEnvioEsPct}
            montoCostoEnvio={montoCostoEnvio}
            total={total}
            onDividirCuenta={() => setOpenModalDividir(true)}
            tieneDivision={filasGuardadas.length > 0}
            divisiones={filasGuardadas}
            formatosPago={formatosPago}
          />
          {esEfectivo && (
            <PagoMontoRecibido
              total={total}
              montoRecibido={montoRecibido}
              cambio={cambio}
              onChangeMonto={(valor) => {
                const aplicar = () => {
                  setMontoRecibido(valor);
                  if (comanda?.ID) {
                    persistirCobro(comanda.ID, metodoPagoId, valor);
                  }
                };
                if (cuentaImpresa) aplicar();
                else editarCampo(aplicar);
              }}
              onBlur={cerrarCampo}
              onFocus={() =>
                setTimeout(
                  () => scrollRef.current?.scrollToEnd({ animated: true }),
                  100,
                )
              }
              disabled={false}
            />
          )}
          <Card
            title="NOTA DE LA COMANDA"
            linealGradient={gb.gradient_blue}
            styleTitleHeader={{ color: "#FFFFFF" }}
            styleHeader={{ width: "100%" }}
            styleBody={{ width: "100%", paddingHorizontal: normalize(12), paddingVertical: normalize(12) }}
          >
            <Pressable
              onPress={
                cuentaImpresa
                  ? undefined
                  : () => {
                      if (requiereNipEdicion && !notaDesbloqueada) {
                        enfocarCampo();
                      }
                    }
              }
            >
              <TextInput
                style={s.notasInput}
                multiline
                numberOfLines={2}
                placeholder="Escribe una nota para la comanda..."
                placeholderTextColor={gb.gray400}
                value={nota}
                onChangeText={cuentaImpresa ? undefined : cambiarNota}
                onFocus={
                  cuentaImpresa
                    ? undefined
                    : () => {
                        enfocarCampo();
                        setTimeout(
                          () =>
                            scrollRef.current?.scrollToEnd({ animated: true }),
                          100,
                        );
                      }
                }
                onBlur={cerrarCampo}
                editable={
                  !cuentaImpresa && (!requiereNipEdicion || notaDesbloqueada)
                }
              />
            </Pressable>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ── FOOTER FIJO ───────────────────────────────────── */}
      <View style={s.footer}>
        {cuentaImpresa ? (
          <View style={s.footerRow}>
            <Button
              styleContainer={{
                flex: 1,
                borderRadius: normalize(10),
                overflow: "hidden",
              }}
              style={s.btnImprimir}
              gradient={[gb.gray300, gb.gray200]}
              onPress={async () => {
                if (configuraciones?.MODO_RESTRICTIVO) {
                  setOpenNipEditarModal(true);
                  return;
                }
                const permitido = await sesionPuedeEntrar({
                  keywords: ["sales"],
                });
                if (!permitido) {
                  mostrarAviso({
                    type: "warning",
                    title: "Sin permiso",
                    message: "No tiene permisos para editar la cuenta.",
                  });
                  return;
                }
                await desbloquearComanda();
              }}
            >
              <Ionicons
                name="create-outline"
                size={normalize(18)}
                color={gb.gray700}
              />
              <Text style={[s.btnImprimirTexto, { color: gb.gray700 }]}>
                Editar Cuenta
              </Text>
            </Button>
            <Button
              styleContainer={{
                flex: 1,
                borderRadius: normalize(10),
                overflow: "hidden",
                opacity: finalizando ? 0.6 : 1,
              }}
              style={s.btnImprimir}
              gradient={["#388E3C", "#18A058"]}
              onPress={solicitarFinalizarVenta}
              disabled={finalizando}
            >
              <Ionicons
                name="checkmark-circle-outline"
                size={normalize(18)}
                color="#FFFFFF"
              />
              <Text style={s.btnImprimirTexto}>
                {finalizando ? "Finalizando..." : "Finalizar venta"}
              </Text>
            </Button>
          </View>
        ) : (
          <Button
            styleContainer={[
              s.btnImprimirContainer,
              !canPrint ? { opacity: 0.45 } : null,
            ]}
            style={s.btnImprimir}
            gradient={gb.gradient_blue}
            onPress={handleImprimirCuenta}
            disabled={imprimiendo || !canPrint}
          >
            <Ionicons
              name="print-outline"
              size={normalize(20)}
              color="#FFFFFF"
            />
            <Text style={s.btnImprimirTexto}>
              {imprimiendo ? "Imprimiendo..." : "Imprimir cuenta"}
            </Text>
          </Button>
        )}
      </View>

      {/* ── MODAL DIVIDIR CUENTA ──────────────────────────── */}
      <ModalDividirCuenta
        visible={openModalDividir}
        onClose={() => setOpenModalDividir(false)}
        total={total}
        formatosPago={formatosPago}
        formatoPagoDefault={metodoPagoId}
        filasGuardadas={filasGuardadas}
        disabled={false}
        onLimpiar={async () => {
          if (!comanda?.ID) return;
          await Database.limpiarPagoCuentaDividida(comanda.ID);
          setFilasGuardadas([]);
        }}
        onGuardar={async (filas) => {
          if (!comanda?.ID) return;
          try {
            await Database.guardarPagoCuentaDividida(comanda.ID, filas);
            setFilasGuardadas(
              filas.map((f) => ({
                TOTAL: f.total,
                FORMA_PAGO: f.formaPago,
                CANTIDAD: f.cantidad,
              })),
            );
            setMontoRecibido(String(total.toFixed(2)));
            if (filas?.[0]?.formaPago != null) {
              setMetodoPagoId(Number(filas[0].formaPago));
              await persistirCobro(
                comanda.ID,
                filas[0].formaPago,
                total.toFixed(2),
              );
            }
            setOpenModalDividir(false);
          } catch (error) {
            console.error("Error guardando pago dividido:", error);
          }
        }}
      />

      <NipModal
        visible={openNipFinalizar}
        onClose={() => setOpenNipFinalizar(false)}
        titulo="Finalizar venta"
        modo="acceso"
        keywords={["sales", "cash"]}
        onSubmit={async () => {
          setOpenNipFinalizar(false);
          await finalizarVenta();
        }}
      />

      {/* ── MODAL NIP (editar comanda) ───────────────────── */}
      <NipModal
        visible={openNipEditarModal}
        onClose={() => setOpenNipEditarModal(false)}
        titulo="Editar comanda"
        modo="acceso"
        keywords={["sales"]}
        onSubmit={async () => {
          setOpenNipEditarModal(false);
          await desbloquearComanda();
        }}
      />


      <NipModal
        visible={openNipDescuento}
        onClose={() => {
          setOpenNipDescuento(false);
          accionDescuentoRef.current = null;
        }}
        titulo="Aplicar descuento"
        modo="acceso"
        keywords={["sales"]}
        onSubmit={async () => {
          setOpenNipDescuento(false);
          const accion = accionDescuentoRef.current;
          accionDescuentoRef.current = null;
          await accion?.();
        }}
      />

      <ModalWarning
        visible={!!articuloAEliminar && !openNipEliminar}
        type="danger"
        title="Eliminar artículo"
        message={`¿Estás seguro de eliminar "${articuloAEliminar?.articulo?.NOMBRE ?? "este artículo"}" de la comanda?`}
        confirmText="Eliminar"
        cancelText="Cancelar"
        onCancel={() => setArticuloAEliminar(null)}
        onConfirm={() => {
          if (pedirNipEliminacion) setOpenNipEliminar(true);
          else confirmarEliminarArticulo();
        }}
      />

      <ModalWarning
        visible={openConfirmCancelar && !openNipCancelarModal}
        type="danger"
        title="Cancelar comanda"
        message={`¿Estás seguro de cancelar el pedido de ${mesa?.NOMBRE ?? "esta mesa"}? Esta acción no se puede deshacer.`}
        confirmText="Sí, cancelar"
        cancelText="No"
        onCancel={() => setOpenConfirmCancelar(false)}
        onConfirm={() => {
          if (pedirNipEliminacion) setOpenNipCancelarModal(true);
          else confirmarCancelarCuenta();
        }}
      />

      <NipModal
        visible={openNipEliminar}
        titulo="Eliminar artículo"
        modo="acceso"
        keywords={["sales"]}
        onClose={() => {
          setOpenNipEliminar(false);
          setArticuloAEliminar(null);
        }}
        onSubmit={confirmarEliminarArticulo}
      />

      <NipModal
        visible={openNipCancelarModal}
        onClose={() => {
          setOpenNipCancelarModal(false);
          setOpenConfirmCancelar(false);
        }}
        titulo="Cancelar comanda"
        modo="acceso"
        keywords={["sales"]}
        onSubmit={confirmarCancelarCuenta}
      />

      <NipModal
        visible={modalNipEdicion}
        titulo="Editar ticket"
        modo="acceso"
        keywords={["sales"]}
        onSubmit={confirmarNipEdicion}
        onClose={cerrarNipEdicion}
      />

      {/* ── MODAL CLIENTE ─────────────────────────────────── */}
      <ModalSeleccionCliente
        visible={openModalCliente}
        onClose={() => {
          setOpenModalCliente(false);
          setAuthHeaderTitulo("Pagar");
        }}
        clientes={clientes}
        clienteSeleccionado={cliente}
        busqueda={buscadorCliente}
        onCambiarBusqueda={setBuscadorCliente}
        onSeleccionar={async (clienteSeleccionado) => {
          if (!comanda?.ID) return;
          try {
            await Database.setClienteEnComanda(
              comanda.ID,
              clienteSeleccionado?.ID ?? null,
            );
            setCliente(clienteSeleccionado ?? null);
            setComanda((prev) =>
              prev
                ? { ...prev, ID_CLIENTE: clienteSeleccionado?.ID ?? null }
                : prev,
            );
            setOpenModalCliente(false);
            setAuthHeaderTitulo("Pagar");
          } catch (error) {
            console.error("Error asignando cliente:", error);
          }
        }}
        onCrearCliente={
          comanda?.ID
            ? async (payload) => {
                const creado = await Database.insertCliente(payload);
                if (!creado) throw new Error("No se creó el cliente");
                await Database.setClienteEnComanda(comanda.ID, creado.ID);
                setCliente(creado);
                setComanda((prev) =>
                  prev ? { ...prev, ID_CLIENTE: creado.ID } : prev,
                );
                setClientes((await Database.getClientes()) ?? []);
                setBuscadorCliente("");
                setOpenModalCliente(false);
                setAuthHeaderTitulo("Pagar");
                // Subir después de asignarlo, para que el reenlace de la
                // sincronización encuentre la comanda ya apuntando a este cliente.
                sincronizarSiHayInternet(
                  () => integracionClientes.sincronizar(),
                  {
                    modulo: "clientes",
                    mensajeFallo:
                      "El cliente se guardó en el dispositivo, pero no se pudo subir al servidor. Súbelo desde Clientes con Actualizar.",
                  },
                );
              }
            : undefined
        }
      />

      <GeneralModal
        visible={mostrarCajaCerrada}
        onRequestClose={() => setMostrarCajaCerrada(false)}
        headerColorGrandien={[gb.red600, gb.red400]}
        iconCloseColor={gb.gray50}
        headerColorText={gb.gray50}
        headerTitle="Caja cerrada"
        scrollable={false}
      >
        <View style={s.modalCajaCerradaContent}>
          <Ionicons
            name="lock-closed-outline"
            size={normalize(42)}
            color={gb.red600}
          />
          <Text style={s.modalCajaCerradaTexto}>
            No hay una caja abierta. Ábrela para poder cobrar y luego
            regresaremos a esta comanda.
          </Text>
          <View style={s.modalCajaCerradaBotones}>
            <Button
              onPress={() => setMostrarCajaCerrada(false)}
              styleContainer={s.modalCajaCerradaBtnContainer}
              style={s.modalCajaCerradaBtnCancelar}
            >
              <Text style={s.modalCajaCerradaBtnCancelarTexto}>Cancelar</Text>
            </Button>
            <Button
              onPress={irAbrirCajaDesdePago}
              styleContainer={s.modalCajaCerradaBtnContainer}
              style={s.modalCajaCerradaBtnAbrir}
            >
              <Text style={s.modalCajaCerradaBtnAbrirTexto}>Abrir caja</Text>
            </Button>
          </View>
        </View>
      </GeneralModal>

      {comanda && (
        <MesasNavButtons
          tabActiva="pagar"
          idMesa={idMesa}
          idComandaPedido={idComandaPedido}
          comandaPayload={comandaPayload}
          tieneCliente={!!(cliente?.ID ?? comanda?.ID_CLIENTE)}
          onPressCliente={irClientes}
        />
      )}
    </SafeAreaView>
  );
};

export default Pago;
