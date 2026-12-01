import { Ionicons } from "@expo/vector-icons";
import HeaderBar from "../../../../components/atoms/HeaderBar/HeaderBar";
import { LinearGradient } from "../../../../components/atoms/FondoSolido/FondoSolido";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Button from "../../../../components/atoms/Button/Button";
import RecoverButton from "../../../../components/atoms/RecoverButton/RecoverButton";
import { normalize } from "../../../../utils/funcionesMaquetado/responsiveWH";
import { gb } from "../../../globalStyles";
import { ComplementosStore } from "../complementosStore";
import { Database } from "./database";
import { s } from "./styles";

const MAX_CANTIDAD = 20;

const paramToString = (value) => {
  if (value == null) return "";
  if (Array.isArray(value)) return String(value[0] ?? "");
  return String(value);
};

const leerEstadoInicial = () => {
  const grupos = ComplementosStore.getGruposDisponibles();
  ComplementosStore.clearGruposDisponibles();

  const seleccionRaw = ComplementosStore.getSeleccionInicial();
  ComplementosStore.clearSeleccionInicial();

  const seleccion = {};
  if (seleccionRaw && typeof seleccionRaw === "object") {
    for (const [k, v] of Object.entries(seleccionRaw)) {
      // Se conserva la cantidad elegida antes (p. ej. 2 porciones de aros)
      seleccion[String(k)] = Math.max(0, Math.floor(Number(v) || 0));
    }
  }

  return {
    grupos: Array.isArray(grupos) ? grupos : [],
    seleccion,
  };
};

const aplanarOpciones = (grupos) => {
  const opciones = [];
  for (const grupo of grupos ?? []) {
    const hijos = grupo.complementos || [];
    if (hijos.length > 0) {
      for (const comp of hijos) {
        opciones.push({
          UUID: String(comp.UUID),
          NOMBRE: comp.NOMBRE,
          PRECIO: Number(comp.PRECIO) || 0,
          nombreGrupo: grupo.NOMBRE,
        });
      }
    } else if (grupo.UUID || grupo.ID) {
      opciones.push({
        UUID: String(grupo.UUID ?? grupo.ID),
        NOMBRE: grupo.NOMBRE,
        PRECIO: Number(grupo.PRECIO) || 0,
        nombreGrupo: "",
      });
    }
  }
  return opciones;
};

const DetalleComplemento = () => {
  const { id_articulo: idArticuloParam, articuloNombre } =
    useLocalSearchParams();
  const idArticulo = paramToString(idArticuloParam).trim();
  const router = useRouter();

  const estadoInicial = useMemo(() => leerEstadoInicial(), []);
  const [gruposComplementos, setGruposComplementos] = useState(
    estadoInicial.grupos,
  );
  const [seleccion, setSeleccion] = useState(estadoInicial.seleccion);
  const [cargando, setCargando] = useState(estadoInicial.grupos.length === 0);

  useEffect(() => {
    let activa = true;

    const cargar = async () => {
      if (gruposComplementos.length > 0) {
        setCargando(false);
        return;
      }
      if (!idArticulo) {
        setCargando(false);
        return;
      }

      setCargando(true);
      try {
        const grupos = await Database.getComplementos(idArticulo);
        if (activa) setGruposComplementos(grupos ?? []);
      } catch (e) {
        console.error("Error cargando complementos:", e);
        if (activa) setGruposComplementos([]);
      } finally {
        if (activa) setCargando(false);
      }
    };

    cargar();
    return () => {
      activa = false;
    };
  }, [idArticulo]);

  const opciones = useMemo(
    () => aplanarOpciones(gruposComplementos),
    [gruposComplementos],
  );

  const cantidadDe = (uuid) => seleccion[String(uuid)] ?? 0;
  const estaSeleccionado = (uuid) => cantidadDe(uuid) > 0;

  // Tocar la fila marca 1 o la quita; con + / − se piden más porciones.
  const toggle = (uuid) => {
    setSeleccion((prev) => ({
      ...prev,
      [String(uuid)]: (prev[String(uuid)] ?? 0) > 0 ? 0 : 1,
    }));
  };

  const cambiarCantidad = (uuid, delta) => {
    setSeleccion((prev) => {
      const actual = prev[String(uuid)] ?? 0;
      const nueva = Math.min(MAX_CANTIDAD, Math.max(0, actual + delta));
      return { ...prev, [String(uuid)]: nueva };
    });
  };

  const totalSeleccionados = useMemo(
    () => opciones.reduce((acc, o) => acc + cantidadDe(o.UUID), 0),
    [opciones, seleccion],
  );

  const costoExtra = useMemo(
    () => opciones.reduce((acc, o) => acc + cantidadDe(o.UUID) * (o.PRECIO || 0), 0),
    [opciones, seleccion],
  );

  const handleGuardar = () => {
    const complementosSeleccionados = opciones
      .filter((o) => estaSeleccionado(o.UUID))
      .map((o) => ({
        UUID: o.UUID,
        NOMBRE: o.NOMBRE,
        PRECIO: o.PRECIO,
        cantidad: cantidadDe(o.UUID),
        nombreGrupo: o.nombreGrupo,
      }));
    ComplementosStore.setSeleccion(complementosSeleccionados);
    router.back();
  };

  return (
    <SafeAreaView edges={["bottom"]} style={s.safeArea}>
      <HeaderBar style={s.header}>
        <RecoverButton />
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={s.headerNombre} numberOfLines={1}>
            {paramToString(articuloNombre) || "Artículo"}
          </Text>
          <Text style={s.headerSubtitulo}>Selecciona complementos</Text>
        </View>
        <View style={{ width: normalize(40) }} />
      </HeaderBar>

      {cargando ? (
        <View
          style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
        >
          <ActivityIndicator color={gb.blue550} />
        </View>
      ) : (
        <ScrollView
          style={s.scroll}
          contentContainerStyle={s.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {opciones.length === 0 ? (
            <Text
              style={{
                textAlign: "center",
                color: gb.gray400,
                marginTop: 40,
                paddingHorizontal: 24,
              }}
            >
              Este artículo no tiene complementos configurados
            </Text>
          ) : (
            <View style={s.seccion}>
              {opciones.map((opcion, idx) => {
                const seleccionado = estaSeleccionado(opcion.UUID);
                const esUltimo = idx === opciones.length - 1;
                return (
                  <Pressable
                    key={opcion.UUID}
                    style={[
                      s.complementoRow,
                      esUltimo && s.complementoRowUltimo,
                      seleccionado && s.complementoRowSeleccionado,
                    ]}
                    onPress={() => toggle(opcion.UUID)}
                  >
                    <Ionicons
                      name={
                        seleccionado ? "checkmark-circle" : "ellipse-outline"
                      }
                      size={normalize(24)}
                      color={seleccionado ? gb.green500 : gb.gray300}
                      style={{ marginRight: normalize(10) }}
                    />
                    <View style={s.complementoInfo}>
                      <Text style={s.complementoNombre}>{opcion.NOMBRE}</Text>
                      {opcion.PRECIO > 0 ? (
                        <Text style={s.complementoPrecio}>
                          +${opcion.PRECIO.toFixed(2)}
                          {cantidadDe(opcion.UUID) > 1 ? " c/u" : ""}
                        </Text>
                      ) : (
                        <Text style={s.complementoSubtotal}>Sin costo</Text>
                      )}
                      {cantidadDe(opcion.UUID) > 1 && opcion.PRECIO > 0 && (
                        <Text style={s.complementoSubtotal}>
                          {cantidadDe(opcion.UUID)} × ${opcion.PRECIO.toFixed(2)} = $
                          {(cantidadDe(opcion.UUID) * opcion.PRECIO).toFixed(2)}
                        </Text>
                      )}
                    </View>
                    {seleccionado && (
                      <View style={s.stepper}>
                        <Pressable
                          onPress={() => cambiarCantidad(opcion.UUID, -1)}
                          style={[s.stepperBoton, s.stepperBotonQuitar]}
                          hitSlop={6}
                          accessibilityLabel={`Quitar una porción de ${opcion.NOMBRE}`}
                        >
                          <Ionicons
                            name={cantidadDe(opcion.UUID) > 1 ? "remove" : "trash-outline"}
                            size={normalize(18)}
                            color={gb.gray800}
                          />
                        </Pressable>
                        <Text style={s.stepperCantidad}>{cantidadDe(opcion.UUID)}</Text>
                        <Pressable
                          onPress={() => cambiarCantidad(opcion.UUID, 1)}
                          style={s.stepperBoton}
                          hitSlop={6}
                          disabled={cantidadDe(opcion.UUID) >= MAX_CANTIDAD}
                          accessibilityLabel={`Agregar una porción de ${opcion.NOMBRE}`}
                        >
                          <Ionicons name="add" size={normalize(18)} color="#FFFFFF" />
                        </Pressable>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          )}
        </ScrollView>
      )}

      <View style={s.footer}>
        {costoExtra > 0 && (
          <View style={s.footerResumen}>
            <Text style={s.footerResumenTexto}>Costo de complementos</Text>
            <Text style={s.footerResumenMonto}>+${costoExtra.toFixed(2)}</Text>
          </View>
        )}
        <Button
          gradient={[gb.green500, gb.green400]}
          onPress={handleGuardar}
          styleContainer={s.botonAnadir}
          disabled={cargando}
        >
          <Text style={s.botonAnadirTexto}>
            {totalSeleccionados > 0
              ? `Agregar ${totalSeleccionados} complemento${totalSeleccionados !== 1 ? "s" : ""}`
              : "Continuar sin complementos"}
          </Text>
        </Button>
      </View>
    </SafeAreaView>
  );
};

export default DetalleComplemento;
