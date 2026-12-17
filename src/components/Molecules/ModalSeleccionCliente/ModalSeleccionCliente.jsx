import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { gb } from "../../../screens/globalStyles";
import { mostrarAviso } from "../../../utils/avisoModal";
import { normalize } from "../../../utils/funcionesMaquetado/responsiveWH";
import Buscador from "../../atoms/Buscador/Buscador";
import Button from "../../atoms/Button/Button";
import { LinearGradient } from "../../atoms/FondoSolido/FondoSolido";
import GeneralModal from "../../atoms/GeneralModal/GeneralModal";
import Input from "../../atoms/Input/Input";
import { s } from "./styles";

const iniciales = (nombre = "") =>
  nombre
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

const FORM_VACIO = {
  nombre: "",
  telefono: "",
  correo: "",
  direccion: "",
  descripcion: "",
};

/**
 * Selección de cliente para la comanda (pantalla Pago).
 * Si recibe `onCrearCliente(payload)`, muestra "Nuevo cliente": formulario
 * igual al de Menu Principal que crea el cliente y lo asigna ("Crear y
 * seleccionar"). `onCrearCliente` debe lanzar error si no se pudo guardar.
 */
const ModalSeleccionCliente = ({
  visible,
  onClose,
  clientes,
  clienteSeleccionado,
  busqueda,
  onCambiarBusqueda,
  onSeleccionar,
  onCrearCliente,
}) => {
  const [vista, setVista] = useState("lista"); // lista | form
  const [form, setForm] = useState(FORM_VACIO);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!visible) {
      setVista("lista");
      setForm(FORM_VACIO);
    }
  }, [visible]);

  const clientesFiltrados = useMemo(() => {
    const texto = String(busqueda ?? "").trim().toLowerCase();
    if (!texto) return clientes ?? [];
    return (clientes ?? []).filter(
      (c) =>
        c.NOMBRE?.toLowerCase().includes(texto) ||
        String(c.TELEFONO ?? "").toLowerCase().includes(texto),
    );
  }, [clientes, busqueda]);

  const campo = (clave) => (valor) =>
    setForm((prev) => ({ ...prev, [clave]: valor }));

  const abrirForm = () => {
    // Si buscaron un nombre que no existe, se usa como nombre inicial.
    const texto = String(busqueda ?? "").trim();
    setForm({ ...FORM_VACIO, nombre: /\d{4,}/.test(texto) ? "" : texto });
    setVista("form");
  };

  const volverLista = () => {
    if (guardando) return;
    setForm(FORM_VACIO);
    setVista("lista");
  };

  const crear = async () => {
    if (guardando) return;
    if (!form.nombre.trim()) {
      mostrarAviso({
        type: "warning",
        title: "Campo requerido",
        message: "El nombre del cliente es obligatorio.",
      });
      return;
    }
    setGuardando(true);
    try {
      await onCrearCliente({
        nombre: form.nombre.trim(),
        telefono: form.telefono.trim(),
        correo: form.correo.trim(),
        direccion: form.direccion.trim(),
        descripcion: form.descripcion.trim(),
      });
      setForm(FORM_VACIO);
      setVista("lista");
    } catch (e) {
      console.error("Error creando cliente:", e);
      mostrarAviso({
        type: "danger",
        title: "Error",
        message: "No se pudo guardar el cliente.",
      });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <GeneralModal
      visible={visible}
      onRequestClose={vista === "form" ? volverLista : onClose}
      headerTitle={vista === "form" ? "Nuevo cliente" : "Seleccionar cliente"}
      headerColorGrandien={gb.gradient_blue}
      headerColorText={gb.gray50}
      iconCloseColor={gb.gray50}
      scrollable={false}
    >
      {vista === "form" ? (
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ maxHeight: normalize(420) }}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={s.formScroll}
          >
            <Input
              label="Nombre completo *"
              placeholder="Ej. Juan Pérez"
              icon="person-outline"
              value={form.nombre}
              onChange={campo("nombre")}
            />
            <Input
              label="Teléfono"
              placeholder="Ej. 33 1234 5678"
              icon="call-outline"
              iconColor={gb.blue500}
              value={form.telefono}
              onChange={campo("telefono")}
              keyboardType="phone-pad"
            />
            <Input
              label="Correo electrónico"
              placeholder="Ej. correo@ejemplo.com"
              icon="mail-outline"
              iconColor={gb.purple550}
              value={form.correo}
              onChange={campo("correo")}
              keyboardType="email-address"
            />
            <Input
              label="Dirección"
              placeholder="Calle, número, colonia…"
              icon="location-outline"
              iconColor={gb.red400}
              value={form.direccion}
              onChange={campo("direccion")}
            />
            <Input
              label="Descripción"
              placeholder="Notas del cliente"
              icon="document-text-outline"
              value={form.descripcion}
              onChange={campo("descripcion")}
            />

            <View style={s.formAcciones}>
              <Pressable
                style={s.btnSecundario}
                onPress={volverLista}
                disabled={guardando}
              >
                <Text style={s.btnSecundarioTexto}>Cancelar</Text>
              </Pressable>
              <LinearGradient
                colors={gb.gradient_blue}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={s.btnPrimario}
              >
                <Pressable
                  style={s.btnPrimarioInner}
                  onPress={crear}
                  disabled={guardando}
                >
                  <Text style={s.btnPrimarioTexto}>
                    {guardando ? "Guardando…" : "Crear y seleccionar"}
                  </Text>
                </Pressable>
              </LinearGradient>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      ) : (
        <>
          <View style={s.buscadorWrapper}>
            <Buscador
              placeholder="Buscar cliente..."
              value={busqueda}
              onChangeText={onCambiarBusqueda}
            />
            {!!onCrearCliente && (
              <Pressable style={s.nuevoClienteBtn} onPress={abrirForm}>
                <Ionicons
                  name="person-add-outline"
                  size={normalize(16)}
                  color={gb.blue550}
                />
                <Text style={s.nuevoClienteTexto}>Nuevo cliente</Text>
              </Pressable>
            )}
          </View>
          <FlatList
            data={clientesFiltrados}
            keyExtractor={(item) => String(item.ID)}
            contentContainerStyle={{ paddingBottom: normalize(20) }}
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={
              <Button
                styleContainer={s.itemContainer}
                style={s.itemBoton}
                onPress={() => onSeleccionar(null)}
              >
                <View style={[s.avatar, { backgroundColor: gb.gray200 }]}>
                  <Ionicons
                    name="person-outline"
                    size={normalize(18)}
                    color={gb.gray500}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.nombre}>Sin cliente</Text>
                </View>
                {!clienteSeleccionado && (
                  <Ionicons
                    name="checkmark-circle"
                    size={normalize(20)}
                    color={gb.green500}
                  />
                )}
              </Button>
            }
            ListEmptyComponent={
              <Text style={s.vacio}>
                {String(busqueda ?? "").trim()
                  ? "Ningún cliente coincide con la búsqueda"
                  : "Sin clientes registrados"}
              </Text>
            }
            renderItem={({ item }) => (
              <Button
                styleContainer={s.itemContainer}
                style={s.itemBoton}
                onPress={() => onSeleccionar(item)}
              >
                <View style={s.avatar}>
                  <Text style={s.avatarTexto}>{iniciales(item.NOMBRE)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.nombre}>{item.NOMBRE}</Text>
                  {!!item.TELEFONO && (
                    <Text style={s.telefono}>{item.TELEFONO}</Text>
                  )}
                </View>
                {clienteSeleccionado?.ID === item.ID && (
                  <Ionicons
                    name="checkmark-circle"
                    size={normalize(20)}
                    color={gb.green500}
                  />
                )}
              </Button>
            )}
          />
        </>
      )}
    </GeneralModal>
  );
};

export default ModalSeleccionCliente;
