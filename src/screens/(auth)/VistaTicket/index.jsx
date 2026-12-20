import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import TicketPreview from "../../../components/Molecules/TicketPreview/TicketPreview";
import { mostrarAviso } from "../../../utils/avisoModal";
import { articuloParaTicket, imprimirCuenta } from "../../../utils/impresion";
import { leerConfiguracionTicket } from "../../../utils/impresion/configuracionTicket";
import { construirLineasCuenta } from "../../../utils/impresion/ticketCuenta";
import { construirLineasPreparacion } from "../../../utils/impresion/ticketsInternos";
import { color as tema } from "../../../utils/theme";

// Venta inventada para ver el ticket sin tener que cobrar.
const EJEMPLO = {
  comanda: { FICHA: 128, FECHA: "27/09/2026 14:32", CONT_IMPRESO: 0, NOTA: "Mesa junto a la ventana" },
  mesa: { NOMBRE: "4" },
  cliente: null,
  articulos: [
    {
      CANTIDAD: 2,
      SUBTOTAL: 60,
      TOTAL: 75,
      NOTA: "Sin cebolla",
      articulo: { NOMBRE: "Tacos al pastor" },
      complementos: [{ CANTIDAD: 1, COMP_NOMBRE: "Queso extra", TOTAL: 15 }],
    },
    { CANTIDAD: 1, SUBTOTAL: 25, TOTAL: 25, articulo: { NOMBRE: "Agua de horchata" }, complementos: [] },
  ],
  totales: { subtotal: 100, total: 100, montoRecibido: 150, cambio: 50 },
  metodoPago: "Efectivo",
};

const VISTAS = [
  { id: "cuenta", texto: "Cuenta (Caja)" },
  { id: "preparacion", texto: "Comanda (Cocina)" },
];

const boton = (activo) => ({
  flex: 1,
  paddingVertical: 12,
  borderRadius: 10,
  alignItems: "center",
  backgroundColor: activo ? tema.primary : tema.surface,
});

const VistaTicket = () => {
  const [config, setConfig] = useState(null);
  const [vista, setVista] = useState("cuenta");
  const [imprimiendo, setImprimiendo] = useState(false);

  useFocusEffect(
    useCallback(() => {
      leerConfiguracionTicket()
        .then(setConfig)
        .catch((e) => console.error("Error leyendo el ticket:", e));
    }, []),
  );

  const imprimirEjemplo = async () => {
    setImprimiendo(true);
    const impresion = await imprimirCuenta(EJEMPLO);
    setImprimiendo(false);
    if (!impresion.ok) {
      mostrarAviso({ type: "warning", title: "No se pudo imprimir", message: impresion.mensaje });
    }
  };

  if (!config) return <ActivityIndicator style={{ flex: 1 }} size="large" color={tema.primary} />;

  const lineas =
    vista === "cuenta"
      ? construirLineasCuenta({
          ...config.contenido,
          comanda: { folio: EJEMPLO.comanda.FICHA, fecha: EJEMPLO.comanda.FECHA, nota: EJEMPLO.comanda.NOTA },
          mesa: EJEMPLO.mesa.NOMBRE,
          articulos: EJEMPLO.articulos.map(articuloParaTicket),
          totales: EJEMPLO.totales,
          metodoPago: EJEMPLO.metodoPago,
        })
      : construirLineasPreparacion({
          ...EJEMPLO,
          punto: { NOMBRE: "Cocina" },
          letra: config.letraArticulos,
        });

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: tema.background }}
      contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 16 }}
    >
      <Text style={{ color: tema.textSecondary, textAlign: "center" }}>
        Así sale en el papel. El mensaje, los datos y el diseño se cambian en
        el panel: Sucursal → Ticket.
      </Text>
      <View style={{ flexDirection: "row", gap: 10 }}>
        {VISTAS.map(({ id, texto }) => (
          <Pressable key={id} onPress={() => setVista(id)} style={boton(vista === id)}>
            <Text style={{ fontWeight: "700", color: vista === id ? tema.textOnPrimary : tema.textSecondary }}>
              {texto}
            </Text>
          </Pressable>
        ))}
      </View>
      <TicketPreview
        lineas={lineas}
        formato={vista === "cuenta" ? config.formatoCuenta : config.formato}
        logo={config.contenido.logo} />
      {vista === "cuenta" && (
        <View style={{ flexDirection: "row" }}>
          <Pressable
            onPress={imprimirEjemplo}
            disabled={imprimiendo}
            style={[boton(true), imprimiendo && { opacity: 0.6 }]}
          >
            <Text style={{ fontWeight: "700", color: tema.textOnPrimary }}>
              {imprimiendo ? "Imprimiendo..." : "Imprimir ejemplo en Caja"}
            </Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
};

export default VistaTicket;
