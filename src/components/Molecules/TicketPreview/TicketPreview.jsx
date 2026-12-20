import { useEffect, useState } from "react";
import { ActivityIndicator, Image, StyleSheet, Text, View } from "react-native";
import { vistaDelTicket } from "../../../utils/impresion/impresora";
import { acomodarEnPapel } from "../../../utils/impresion/ticketCuenta";

/** Muestra la misma imagen, punto por punto, que se manda a la impresora. */
const TicketPreview = ({ lineas, formato, logo }) => {
  const [imagen, setImagen] = useState(null);
  const [error, setError] = useState(false);
  // Las líneas se arman en cada render: se comparan por contenido
  const contenido = JSON.stringify(lineas);

  useEffect(() => {
    let vigente = true;
    vistaDelTicket(acomodarEnPapel(JSON.parse(contenido), formato), formato, logo)
      .then((img) => {
        if (!vigente) return;
        setImagen(img);
        setError(false);
      })
      .catch((e) => {
        console.warn("[TicketPreview]", e?.message ?? e);
        if (vigente) setError(true);
      });
    return () => {
      vigente = false;
    };
  }, [contenido, formato, logo]);

  return (
    <View style={s.papel}>
      {error && <Text style={s.error}>No se pudo mostrar la vista previa.</Text>}
      {!error && !imagen && <ActivityIndicator color="#111111" />}
      {!error && imagen && (
        <Image
          source={{ uri: imagen.vista }}
          style={{ width: "100%", aspectRatio: imagen.ancho / imagen.alto }}
        />
      )}
    </View>
  );
};

// El papel es blanco con tinta negra también en modo oscuro.
const s = StyleSheet.create({
  papel: {
    width: "100%",
    maxWidth: 360,
    alignSelf: "center",
    backgroundColor: "#ffffff",
    paddingHorizontal: 18,
    paddingVertical: 24,
    borderWidth: 1,
    borderColor: "#dedede",
  },
  error: { color: "#111111", textAlign: "center" },
});

export default TicketPreview;
