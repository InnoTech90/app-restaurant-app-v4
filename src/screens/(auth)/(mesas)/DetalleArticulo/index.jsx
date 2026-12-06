import { Ionicons } from "@expo/vector-icons";
import HeaderBar from "../../../../components/atoms/HeaderBar/HeaderBar";
import { LinearGradient } from "../../../../components/atoms/FondoSolido/FondoSolido";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Button from "../../../../components/atoms/Button/Button";
import InputCantidad from "../../../../components/atoms/InputCantidad/InputCantidad";
import RecoverButton from "../../../../components/atoms/RecoverButton/RecoverButton";
import NipModal from "../../../../components/Molecules/NipModal/NipModal";
import { normalize } from "../../../../utils/funcionesMaquetado/responsiveWH";
import { useEdicionTicket } from "../../../../utils/useEdicionTicket";
import { mostrarAviso } from "../../../../utils/avisoModal";
import {
  cantidadesDeLista,
  describirRegla,
  mensajeFaltantes,
  reglaGrupo,
  totalGrupo,
  validarComplementos,
} from "../../../../utils/reglasComplementos";
import { gb } from "../../../globalStyles";
import { ComplementosStore } from "../complementosStore";
import { Database } from "./database";
import { s } from "./styles";

import { color as tema } from "../../../../utils/theme";
const DetalleArticulo = () => {
  const {
    articulo: articuloRaw,
    id_mesa: idMesa,
    modo,
    id_comanda_articulo: idComandaArticulo,
    id_articulo: idArticuloParam,
  } = useLocalSearchParams();

  const esEdicion = modo === "editar" && !!idComandaArticulo;
  const router = useRouter();
  const cargadoRef = useRef(false);

  const articuloParam = useMemo(() => {
    if (!articuloRaw) return null;
    try {
      return typeof articuloRaw === "string"
        ? JSON.parse(articuloRaw)
        : articuloRaw;
    } catch {
      return null;
    }
  }, [articuloRaw]);

  const [articulo, setArticulo] = useState(articuloParam);
  const [cantidad, setCantidad] = useState(1);
  const [notas, setNotas] = useState("");
  const [descuentoPct, setDescuentoPct] = useState("");
  const [descuentoMonto, setDescuentoMonto] = useState("");
  const [tieneGruposComplementos, setTieneGruposComplementos] = useState(false);
  const [gruposComplementos, setGruposComplementos] = useState([]);
  const [complementosSeleccionados, setComplementosSeleccionados] = useState(
    [],
  );
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [config, setConfig] = useState(null);
  const [modalNipDescuento, setModalNipDescuento] = useState(false);
  const [descuentoDesbloqueado, setDescuentoDesbloqueado] = useState(false);
  const accionDescuentoRef = useRef(null);

  const {
    modalNipEdicion,
    cerrarNipEdicion,
    solicitarEdicion,
    confirmarNipEdicion,
  } = useEdicionTicket(config);

  const pedirNipDescuento = (accion) => {
    if (descuentoDesbloqueado) {
      accion?.();
      return;
    }
    accionDescuentoRef.current = () => {
      setDescuentoDesbloqueado(true);
      accion?.();
    };
    setModalNipDescuento(true);
  };


  useEffect(() => {
    Database.getConfiguraciones().then(setConfig).catch(console.error);
  }, []);

  const idArticulo = String(
    idArticuloParam || articulo?.UUID || articuloParam?.UUID || "",
  );
  const precioBase = Number(articulo?.PRECIO ?? 0) || 0;

  // Al volver de DetalleComplemento, aplicar selección
  useFocusEffect(
    useCallback(() => {
      const seleccion = ComplementosStore.getSeleccion();
      if (seleccion !== null) {
        setComplementosSeleccionados(
          (seleccion || []).map((c) => ({
            UUID: String(c.UUID),
            NOMBRE: c.NOMBRE,
            PRECIO: Number(c.PRECIO) || 0,
            cantidad: Number(c.cantidad) || 1,
            nombreGrupo: c.nombreGrupo ?? "",
          })),
        );
        ComplementosStore.clear();
      }
    }, []),
  );

  useEffect(() => {
    let activa = true;
    cargadoRef.current = false;

    const cargar = async () => {
      setCargando(true);
      try {
        let articuloActual = articuloParam;
        let comps = [];
        let cantidadInicial = 1;
        let notasInicial = "";
        let subtotalGuardado = null;
        let totalGuardado = null;
        let descuentoGuardado = null;
        let idArticuloComanda = null;

        if (esEdicion) {
          const data = await Database.getComandaArticuloCompleto(
            Number(idComandaArticulo),
          );
          if (!activa) return;
          if (data?.articulo) articuloActual = data.articulo;
          if (data?.renglon) {
            cantidadInicial = Number(data.renglon.CANTIDAD) || 1;
            notasInicial = data.renglon.NOTA ?? "";
            subtotalGuardado = Number(data.renglon.SUBTOTAL) || 0;
            totalGuardado = Number(data.renglon.TOTAL) || 0;
            descuentoGuardado = Number(data.renglon.DESCUENTO);
            idArticuloComanda = data.renglon.ID_ARTICULO ?? null;
          }
          comps = (data?.complementos ?? []).map((c) => ({
            UUID: String(c.UUID),
            NOMBRE: c.NOMBRE,
            PRECIO: Number(c.PRECIO) || 0,
            cantidad: Number(c.cantidad) || 1,
          }));
        }

        const idArt = String(
          idArticuloParam ||
            idArticuloComanda ||
            articuloActual?.UUID ||
            articuloActual?.ID ||
            "",
        ).trim();
        const grupos = idArt ? await Database.getComplementos(idArt) : [];
        if (!activa) return;

        setArticulo(articuloActual);
        setCantidad(cantidadInicial);
        setNotas(notasInicial);
        setComplementosSeleccionados(comps);
        setGruposComplementos(grupos ?? []);
        setTieneGruposComplementos((grupos ?? []).length > 0);

        if (esEdicion && subtotalGuardado != null && totalGuardado != null) {
          const costo = comps.reduce(
            (acc, c) => acc + (c.PRECIO || 0) * (c.cantidad || 0),
            0,
          );
          const desc =
            Number.isFinite(descuentoGuardado) && descuentoGuardado > 0
              ? descuentoGuardado
              : Math.max(0, subtotalGuardado + costo - totalGuardado);
          if (desc > 0) {
            setDescuentoMonto(desc.toFixed(2));
            setDescuentoPct(
              subtotalGuardado > 0
                ? ((desc / subtotalGuardado) * 100).toFixed(2)
                : "",
            );
          }
        }

        cargadoRef.current = true;
      } catch (e) {
        console.error("Error cargando detalle artículo:", e);
      } finally {
        if (activa) setCargando(false);
      }
    };

    cargar();
    return () => {
      activa = false;
    };
  }, [esEdicion, idComandaArticulo, idArticuloParam, articuloRaw]);

  const totalBruto = precioBase * cantidad;

  const onChangePct = (val) => {
    pedirNipDescuento(() => aplicarDescuentoPct(val));
  };

  const aplicarDescuentoPct = (val) => {
    let num = val.replace(/[^0-9.]/g, "");
    if (num === "" || isNaN(parseFloat(num))) {
      setDescuentoPct("");
      setDescuentoMonto("");
      return;
    }
    let pct = parseFloat(num);
    if (pct > 100) {
      pct = 100;
      num = "100";
    }
    setDescuentoPct(num);
    setDescuentoMonto(((totalBruto * pct) / 100).toFixed(2));
  };

  const onChangeMonto = (val) => {
    pedirNipDescuento(() => aplicarDescuentoMonto(val));
  };

  const aplicarDescuentoMonto = (val) => {
    let num = val.replace(/[^0-9.]/g, "");
    if (num === "" || isNaN(parseFloat(num))) {
      setDescuentoMonto("");
      setDescuentoPct("");
      return;
    }
    let monto = parseFloat(num);
    if (totalBruto > 0 && monto > totalBruto) {
      monto = totalBruto;
      num = totalBruto.toFixed(2);
    }
    setDescuentoMonto(num);
    setDescuentoPct(
      totalBruto > 0 ? Math.min(100, (monto / totalBruto) * 100).toFixed(2) : "",
    );
  };

  const descuento = useMemo(() => {
    const d = parseFloat(descuentoMonto);
    if (isNaN(d)) return 0;
    return Math.min(d, totalBruto);
  }, [descuentoMonto, totalBruto]);

  const costoComplementos = useMemo(
    () =>
      complementosSeleccionados.reduce(
        (acc, c) => acc + (c.PRECIO || 0) * (c.cantidad || 0),
        0,
      ),
    [complementosSeleccionados],
  );

  const total = totalBruto - descuento + costoComplementos;

  // Grupos obligatorios (o con mínimo) que aún no se completan.
  const cantidadesComp = useMemo(
    () => cantidadesDeLista(complementosSeleccionados),
    [complementosSeleccionados],
  );
  const faltantes = useMemo(
    () => validarComplementos(gruposComplementos, cantidadesComp),
    [gruposComplementos, cantidadesComp],
  );
  const gruposObligatorios = useMemo(
    () =>
      (gruposComplementos ?? []).filter(
        (g) => reglaGrupo(g).requerido && (g.complementos ?? []).length > 0,
      ),
    [gruposComplementos],
  );

  const abrirComplementos = async () => {
    const navegar = async () => {
      const id = String(
        idArticuloParam || articulo?.UUID || articulo?.ID || "",
      ).trim();
      if (!id && gruposComplementos.length === 0) return;

      const seleccionInicial = Object.fromEntries(
        complementosSeleccionados
          .filter((c) => c.UUID)
          .map((c) => [String(c.UUID), Number(c.cantidad) || 0]),
      );
      ComplementosStore.setSeleccionInicial(seleccionInicial);

      let grupos = gruposComplementos;
      if (!grupos?.length && id) {
        try {
          grupos = await Database.getComplementos(id);
          setGruposComplementos(grupos ?? []);
          setTieneGruposComplementos((grupos ?? []).length > 0);
        } catch (e) {
          console.error("Error recargando complementos:", e);
          grupos = [];
        }
      }
      ComplementosStore.setGruposDisponibles(grupos ?? []);

      router.push({
        pathname: "/DetalleComplemento",
        params: {
          id_articulo: id,
          articuloNombre: articulo?.NOMBRE ?? "",
        },
      });
    };

    if (!esEdicion) {
      await navegar();
      return;
    }
    solicitarEdicion(navegar);
  };

  const payloadArticulo = () => ({
    ID_ARTICULO: articulo.UUID,
    CANTIDAD: cantidad,
    PRECIO_VENTA: precioBase,
    NOTA: notas,
    DESCUENTO: descuento,
    SUBTOTAL: totalBruto,
    TOTAL: total,
    complementos: complementosSeleccionados.map((c) => ({
      ID_COMPLEMENTO: c.UUID,
      CANTIDAD: c.cantidad || 1,
      PRECIO_VENTA: c.PRECIO || 0,
      NOTA: c.NOMBRE ?? "",
      SUBTOTAL: (c.PRECIO || 0) * (c.cantidad || 1),
      TOTAL: (c.PRECIO || 0) * (c.cantidad || 1),
    })),
  });

  const handleGuardar = async () => {
    if (guardando || !articulo) return;
    if (faltantes.length > 0) {
      mostrarAviso({
        type: "warning",
        title: "Faltan complementos",
        message: `Antes de agregar el artículo completa:
${mensajeFaltantes(faltantes)}`,
        confirmText: "Elegir complementos",
        onConfirm: () => abrirComplementos(),
      });
      return;
    }

    const guardar = async () => {
      setGuardando(true);
      try {
        if (esEdicion) {
          await Database.updateComandaArticulo(
            Number(idComandaArticulo),
            payloadArticulo(),
          );
        } else {
          await Database.insertComanda({
            id_mesa: idMesa,
            nota: "",
            articulos: [payloadArticulo()],
          });
        }
        router.back();
      } catch (err) {
        console.error("Error guardando comanda:", err);
      } finally {
        setGuardando(false);
      }
    };

    if (!esEdicion) {
      await guardar();
      return;
    }
    solicitarEdicion(guardar);
  };

  const handleCambiarCantidad = (val) => {
    if (!esEdicion) {
      setCantidad(val);
      return;
    }
    solicitarEdicion(() => setCantidad(Number(val) || 1));
  };

  if (cargando) {
    return (
      <SafeAreaView
        edges={["bottom"]}
        style={{
          flex: 1,
          backgroundColor: gb.gray50,
          justifyContent: "center",
        }}
      >
        <ActivityIndicator color={gb.blue550} size="large" />
      </SafeAreaView>
    );
  }

  if (!articulo) {
    return (
      <SafeAreaView
        edges={["bottom"]}
        style={{ flex: 1, backgroundColor: tema.background }}
      >
        <Text>Sin artículo</Text>
      </SafeAreaView>
    );
  }

  const mostrarComplementos =
    tieneGruposComplementos || complementosSeleccionados.length > 0 || !!idArticulo;

  return (
    <SafeAreaView edges={["bottom"]} style={{ flex: 1, backgroundColor: tema.background }}>
      <HeaderBar style={s.header}>
        <RecoverButton />
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={s.headerNombre} numberOfLines={1}>
            {articulo.NOMBRE}
          </Text>
          <Text style={s.headerPrecioBase}>
            ${Number(precioBase).toFixed(2)} por unidad
          </Text>
        </View>
        <View style={{ width: normalize(40) }} />
      </HeaderBar>

      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={s.seccion}>
          <Text style={s.seccionTitulo}>Notas de cocina</Text>
          <TextInput
            style={s.textArea}
            placeholder="Ej: sin sal, término medio..."
            placeholderTextColor={gb.gray400}
            value={notas}
            onChangeText={setNotas}
            multiline
            numberOfLines={3}
          />
        </View>

        {mostrarComplementos && (
          <View style={s.seccion}>
            <Text style={s.seccionTitulo}>Complementos</Text>
            {gruposObligatorios.map((g) => {
              const necesarios = reglaGrupo(g).necesarios;
              const llevas = totalGrupo(g, cantidadesComp);
              const listo = llevas >= necesarios;
              return (
                <View key={`obl-${g.UUID ?? g.ID}`} style={s.obligatorioFila}>
                  <Ionicons
                    name={listo ? "checkmark-circle" : "alert-circle"}
                    size={normalize(18)}
                    color={listo ? gb.green500 : gb.red500}
                  />
                  <Text style={s.obligatorioTexto} numberOfLines={1}>
                    {g.NOMBRE} · {describirRegla(g)}
                  </Text>
                  <Text style={[s.obligatorioContador, { color: listo ? gb.green600 : gb.red500 }]}>
                    {llevas}/{necesarios}
                  </Text>
                </View>
              );
            })}
            <Pressable style={s.botonComplementos} onPress={abrirComplementos}>
              <Ionicons
                name="add-circle-outline"
                size={normalize(20)}
                color={gb.blue550}
              />
              <Text style={s.botonComplementosTexto}>
                {complementosSeleccionados.length > 0
                  ? `${complementosSeleccionados.length} complemento${complementosSeleccionados.length !== 1 ? "s" : ""} · Editar`
                  : "+ Seleccionar complementos"}
              </Text>
            </Pressable>

            {complementosSeleccionados.map((comp) => (
              <View key={comp.UUID} style={s.resumenFila}>
                <Text style={s.resumenTextoIzq}>
                  {comp.NOMBRE} ×{comp.cantidad}
                </Text>
                <Text style={[s.resumenTextoDer, { color: gb.green600 }]}>
                  +${((comp.PRECIO || 0) * comp.cantidad).toFixed(2)}
                </Text>
              </View>
            ))}
          </View>
        )}

        <View style={s.seccion}>
          <Text style={s.seccionTitulo}>Cantidad</Text>
          <View style={s.cantidadRow}>
            <Text style={s.cantidadLabel}>Unidades</Text>
            <InputCantidad
              value={cantidad}
              onChange={handleCambiarCantidad}
              style={s.inputCantidad}
            />
          </View>
        </View>

        <View style={s.seccion}>
          <Text style={s.seccionTitulo}>Descuento</Text>
          <Pressable
            onPress={() => {
              if (!descuentoDesbloqueado) pedirNipDescuento(() => {});
            }}
          >
            <View style={s.descuentoRow} pointerEvents={descuentoDesbloqueado ? "auto" : "none"}>
              <View style={s.descuentoItem}>
                <Text style={s.descuentoLabel}>Porcentaje (%)</Text>
                <TextInput
                  style={s.descuentoInput}
                  placeholder="0.00"
                  placeholderTextColor={gb.gray400}
                  value={descuentoPct}
                  onChangeText={onChangePct}
                  keyboardType="decimal-pad"
                  editable={descuentoDesbloqueado}
                />
              </View>
              <View style={s.descuentoItem}>
                <Text style={s.descuentoLabel}>Monto ($)</Text>
                <TextInput
                  style={s.descuentoInput}
                  placeholder="0.00"
                  placeholderTextColor={gb.gray400}
                  value={descuentoMonto}
                  onChangeText={onChangeMonto}
                  keyboardType="decimal-pad"
                  editable={descuentoDesbloqueado}
                />
              </View>
            </View>
          </Pressable>
        </View>

        <View style={s.seccion}>
          <Text style={s.seccionTitulo}>Resumen</Text>
          <View style={s.resumenFila}>
            <Text style={s.resumenTextoIzq}>
              {articulo.NOMBRE} ×{cantidad}
            </Text>
            <Text style={s.resumenTextoDer}>${totalBruto.toFixed(2)}</Text>
          </View>

          {complementosSeleccionados.map((comp) => (
            <View key={`res-${comp.UUID}`} style={s.resumenFila}>
              <Text style={s.resumenTextoIzq}>
                {comp.NOMBRE} ×{comp.cantidad}
              </Text>
              <Text style={[s.resumenTextoDer, { color: gb.green600 }]}>
                +${((comp.PRECIO || 0) * comp.cantidad).toFixed(2)}
              </Text>
            </View>
          ))}

          {descuento > 0 && (
            <View style={s.resumenFila}>
              <Text style={s.resumenTextoIzq}>Descuento</Text>
              <Text style={[s.resumenTextoDer, { color: gb.red600 }]}>
                -${descuento.toFixed(2)}
              </Text>
            </View>
          )}

          <View style={s.resumenDivider} />

          <View style={s.totalRow}>
            <Text style={s.totalLabel}>Total</Text>
            <Text style={s.totalValor}>${total.toFixed(2)}</Text>
          </View>
        </View>
      </ScrollView>

      <View style={s.footer}>
        <Button
          gradient={
            guardando || faltantes.length > 0
              ? [gb.gray300, gb.gray400]
              : gb.gradient_blue
          }
          onPress={handleGuardar}
          styleContainer={s.botonAgregar}
          disabled={guardando}
        >
          <Text style={s.botonAgregarTexto}>
            {guardando
              ? "Guardando..."
              : faltantes.length > 0
                ? "Faltan complementos obligatorios"
              : esEdicion
                ? `Guardar cambios · $${total.toFixed(2)}`
                : `Agregar al pedido · $${total.toFixed(2)}`}
          </Text>
        </Button>
      </View>

      <NipModal
        visible={modalNipEdicion}
        titulo="Editar ticket"
        modo="acceso"
        keywords={["sales"]}
        onSubmit={confirmarNipEdicion}
        onClose={cerrarNipEdicion}
      />

      <NipModal
        visible={modalNipDescuento}
        titulo="Aplicar descuento"
        modo="acceso"
        keywords={["sales"]}
        onSubmit={() => {
          setModalNipDescuento(false);
          const accion = accionDescuentoRef.current;
          accionDescuentoRef.current = null;
          accion?.();
        }}
        onClose={() => {
          setModalNipDescuento(false);
          accionDescuentoRef.current = null;
        }}
      />
    </SafeAreaView>
  );
};

export default DetalleArticulo;
