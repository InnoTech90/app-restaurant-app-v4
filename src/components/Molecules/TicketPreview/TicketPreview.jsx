import { useEffect, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { prepararLogo } from "../../../utils/impresion/impresora";
import {
  RAYAS,
  acomodarEnPapel,
  altoDeTexto,
  estiloDeTexto,
} from "../../../utils/impresion/ticketCuenta";

/** Papel con los mismos renglones y proporciones que recibe la impresora. */
const TicketPreview = ({ lineas, formato, logo }) => {
  const [anchoPapel, setAnchoPapel] = useState(0);
  const [imagenLogo, setImagenLogo] = useState(null);
  const escala = anchoPapel / formato.puntos; // pixeles por punto de impresora

  useEffect(() => {
    let vigente = true;
    prepararLogo(logo).then((img) => vigente && setImagenLogo(img));
    return () => {
      vigente = false;
    };
  }, [logo]);

  const pintar = (renglon, i) => {
    if (renglon.tipo === "espacio") return <View key={i} style={{ height: renglon.puntos * escala }} />;

    if (renglon.tipo === "logo") {
      if (!imagenLogo) return null;
      return (
        <Image
          key={i}
          source={{ uri: imagenLogo.vista }}
          resizeMode="contain"
          style={{
            alignSelf: "center",
            width: imagenLogo.ancho * escala,
            height: imagenLogo.alto * escala,
          }}
        />
      );
    }

    if (renglon.tipo === "raya") {
      const { grosor, aire } = RAYAS[renglon.estilo];
      const grueso = Math.max(1, grosor * escala);
      return (
        <View key={i} style={[s.raya, { height: grueso, marginVertical: aire * escala }]}>
          {renglon.estilo === "puntos" ? (
            Array.from({ length: 64 }, (_, n) => <View key={n} style={s.punto} />)
          ) : (
            <View style={s.trazo} />
          )}
        </View>
      );
    }

    const { alto, tamanoLetra, estirar } = estiloDeTexto(renglon, formato, escala);
    return (
      <View
        key={i}
        style={[
          { height: alto, width: formato.columnas * formato.anchoLetra * escala },
          s.renglon,
          renglon.invertido && {
            backgroundColor: TINTA,
            height: formato.altoLetra * renglon.alto * escala,
            marginBottom: (altoDeTexto(renglon, formato) - formato.altoLetra * renglon.alto) * escala,
          },
        ]}
      >
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          ellipsizeMode="clip"
          style={[
            s.texto,
            {
              fontSize: tamanoLetra,
              lineHeight: tamanoLetra * 1.25,
              width: anchoPapel + tamanoLetra * 2,
              transform: [{ scaleY: estirar }],
            },
            renglon.negrita && s.negrita,
            renglon.invertido && { color: PAPEL, textShadowColor: PAPEL },
          ]}
        >
          {renglon.texto}
        </Text>
      </View>
    );
  };

  return (
    <View style={s.papel}>
      <View onLayout={(e) => setAnchoPapel(e.nativeEvent.layout.width)}>
        {anchoPapel > 0 && acomodarEnPapel(lineas, formato).map(pintar)}
      </View>
    </View>
  );
};

// El papel es blanco con tinta negra también en modo oscuro.
const PAPEL = "#ffffff";
const TINTA = "#111111";

const s = StyleSheet.create({
  papel: {
    width: "100%",
    maxWidth: 360,
    alignSelf: "center",
    backgroundColor: PAPEL,
    paddingHorizontal: 18,
    paddingVertical: 24,
    borderWidth: 1,
    borderColor: "#dedede",
  },
  renglon: { alignSelf: "center", justifyContent: "center", overflow: "hidden" },
  texto: { fontFamily: "monospace", color: TINTA },
  // fontWeight ensancharía las letras y descuadraría los montos
  negrita: { textShadowOffset: { width: 0.7, height: 0 }, textShadowRadius: 0.1, textShadowColor: TINTA },
  raya: { flexDirection: "row", justifyContent: "space-between" },
  trazo: { flex: 1, backgroundColor: TINTA },
  punto: { width: 2, backgroundColor: TINTA },
});

export default TicketPreview;
