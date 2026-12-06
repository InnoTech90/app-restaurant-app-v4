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
import { mostrarAviso } from "../../../../utils/avisoModal";
import {
  MAX_CANTIDAD_COMPLEMENTO as MAX_CANTIDAD,
  describirRegla,
  mensajeFaltantes,
  reglaGrupo,
  totalGrupo,
  validarComplementos,
} from "../../../../utils/reglasComplementos";
import { ComplementosStore } from "../complementosStore";
import { Database } from "./database";
import { s } from "./styles";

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

// Grupos con sus complementos ya normalizados y su regla (obligatorio, tope…).
const prepararGrupos = (grupos) =>
  (grupos ?? [])
    .filter((g) => (g.complementos ?? []).length > 0)
    .map((g) => ({
      UUID: String(g.UUID ?? g.ID),
      NOMBRE: g.NOMBRE,
      regla: reglaGrupo(g),
      complementos: g.complementos.map((c) => ({
        UUID: String(c.UUID),
        NOMBRE: c.NOMBRE,
        PRECIO: Number(c.PRECIO) || 0,
        nombreGrupo: g.NOMBRE,
      })),
      original: g,
    }));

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

  const grupos = useMemo(
    () => prepararGrupos(gruposComplementos),
    [gruposComplementos],
  );
  const opciones = useMemo(
    () => grupos.flatMap((g) => g.complementos),
    [grupos],
  );

  const cantidadDe = (uuid) => seleccion[String(uuid)] ?? 0;
  const estaSeleccionado = (uuid) => cantidadDe(uuid) > 0;
  const totalDe = (grupo) => totalGrupo(grupo, seleccion);

  // Cuántas porciones más admite este complemento (tope del grupo y tope por renglón).
  const disponiblePara = (grupo, uuid) => {
    const porRenglon = MAX_CANTIDAD - cantidadDe(uuid);
    if (grupo.regla.max == null) return porRenglon;
    return Math.min(porRenglon, grupo.regla.max - totalDe(grupo));
  };

  const avisarTope = (grupo) =>
    mostrarAviso({
      type: "warning",
      title: "Llegaste al máximo",
      message: `En "${grupo.NOMBRE}" puedes elegir hasta ${grupo.regla.max}. Quita alguno para cambiarlo.`,
    });

  // Tocar la fila marca 1 o la quita; con + / − se piden más porciones.
  const toggle = (grupo, uuid) => {
    const id = String(uuid);
    if (estaSeleccionado(id)) {
      setSeleccion((prev) => ({ ...prev, [id]: 0 }));
      return;
    }
    if (!grupo.regla.multiple) {
      // Selección única: el nuevo reemplaza al anterior del mismo grupo.
      setSeleccion((prev) => {
        const sig = { ...prev };
        for (const c of grupo.complementos) sig[c.UUID] = 0;
        sig[id] = 1;
        return sig;
      });
      return;
    }
    if (disponiblePara(grupo, id) <= 0) {
      avisarTope(grupo);
      return;
    }
    setSeleccion((prev) => ({ ...prev, [id]: 1 }));
  };

  const cambiarCantidad = (grupo, uuid, delta) => {
    const id = String(uuid);
    if (delta > 0 && disponiblePara(grupo, id) <= 0) return; // tope: no hace nada
    setSeleccion((prev) => {
      const actual = prev[id] ?? 0;
      const nueva = Math.min(MAX_CANTIDAD, Math.max(0, actual + delta));
      return { ...prev, [id]: nueva };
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

  const faltantes = useMemo(
    () => validarComplementos(grupos.map((g) => g.original), seleccion),
    [grupos, seleccion],
  );

  const handleGuardar = () => {
    if (faltantes.length > 0) {
      mostrarAviso({
        type: "warning",
        title: "Faltan complementos",
        message: mensajeFaltantes(faltantes),
      });
      return;
    }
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
          {grupos.length === 0 ? (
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
            grupos.map((grupo) => {
              const llevas = totalDe(grupo);
              const { requerido, necesarios, max } = grupo.regla;
              const completo = requerido ? llevas >= necesarios : true;
              const lleno = max != null && llevas >= max;
              return (
                <View
                  key={grupo.UUID}
                  style={[s.seccion, requerido && !completo && s.seccionPendiente]}
                >
                  <View style={s.grupoHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.grupoNombre}>{grupo.NOMBRE}</Text>
                      <Text style={s.grupoRegla}>{describirRegla(grupo.original)}</Text>
                    </View>
                    {requerido && (
                      <View
                        style={[
                          s.badge,
                          completo ? s.badgeCompleto : s.badgeObligatorio,
                        ]}
                      >
                        {completo && (
                          <Ionicons name="checkmark" size={normalize(12)} color="#FFFFFF" />
                        )}
                        <Text style={s.badgeTexto}>
                          {completo ? "Listo" : "Obligatorio"}
                        </Text>
                      </View>
                    )}
                    {max != null && (
                      <Text style={[s.grupoContador, lleno && s.grupoContadorLleno]}>
                        {llevas}/{max}
                      </Text>
                    )}
                  </View>
                  {grupo.complementos.map((opcion, idx) => {
                    const seleccionado = estaSeleccionado(opcion.UUID);
                    const esUltimo = idx === grupo.complementos.length - 1;
                    const puedeSumar = disponiblePara(grupo, opcion.UUID) > 0;
                    return (
                      <Pressable
                        key={opcion.UUID}
                        style={[
                          s.complementoRow,
                          esUltimo && s.complementoRowUltimo,
                          seleccionado && s.complementoRowSeleccionado,
                        ]}
                        onPress={() => toggle(grupo, opcion.UUID)}
                      >
                        <Ionicons
                          name={
                            seleccionado
                              ? "checkmark-circle"
                              : grupo.regla.multiple
                                ? "ellipse-outline"
                                : "radio-button-off"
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
                          // El contenedor atrapa los toques: tocar el número o el +
                          // bloqueado ya no cae en la fila (antes la desmarcaba y
                          // la cantidad volvía a 0).
                          <Pressable style={s.stepper} onPress={() => {}}>
                            <Pressable
                              onPress={() => cambiarCantidad(grupo, opcion.UUID, -1)}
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
                              onPress={() => cambiarCantidad(grupo, opcion.UUID, 1)}
                              style={[s.stepperBoton, !puedeSumar && s.stepperBotonBloqueado]}
                              hitSlop={6}
                              accessibilityState={{ disabled: !puedeSumar }}
                              accessibilityLabel={`Agregar una porción de ${opcion.NOMBRE}`}
                            >
                              <Ionicons name="add" size={normalize(18)} color="#FFFFFF" />
                            </Pressable>
                          </Pressable>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              );
            })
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
          gradient={
            faltantes.length > 0
              ? [gb.gray300, gb.gray400]
              : [gb.green500, gb.green400]
          }
          onPress={handleGuardar}
          styleContainer={s.botonAnadir}
          disabled={cargando}
        >
          <Text style={s.botonAnadirTexto}>
            {faltantes.length > 0
              ? `Completa ${faltantes[0].nombre} (${faltantes[0].llevas}/${faltantes[0].necesarios})`
              : totalSeleccionados > 0
              ? `Agregar ${totalSeleccionados} complemento${totalSeleccionados !== 1 ? "s" : ""}`
              : "Continuar sin complementos"}
          </Text>
        </Button>
      </View>
    </SafeAreaView>
  );
};

export default DetalleComplemento;
