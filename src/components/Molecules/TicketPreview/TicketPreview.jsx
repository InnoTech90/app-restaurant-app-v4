import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { acomodarEnPapel } from "../../../utils/impresion/ticketCuenta";

/** Ancho de una letra monoespaciada respecto a su tamaño. */
const PROPORCION_LETRA = 0.602;

/** Papel con los mismos renglones que recibe la impresora. */
const TicketPreview = ({ lineas, columnas }) => {
  const [ancho, setAncho] = useState(0);
  const fontSize = ancho / columnas / PROPORCION_LETRA;

  return (
    <View style={s.papel}>
      <View onLayout={(e) => setAncho(e.nativeEvent.layout.width)}>
        {ancho > 0 &&
          acomodarEnPapel(lineas, columnas).map((renglon, i) => (
            <View key={i} style={{ height: fontSize * (renglon.grande ? 2.3 : 1.3), justifyContent: "center" }}>
              <Text
                allowFontScaling={false}
                numberOfLines={1}
                ellipsizeMode="clip"
                style={[
                  s.texto,
                  { fontSize, lineHeight: fontSize * 1.3, width: ancho + fontSize },
                  renglon.negrita && s.negrita,
                  renglon.grande && { transform: [{ scaleY: 1.8 }] },
                ]}
              >
                {renglon.texto}
              </Text>
            </View>
          ))}
      </View>
    </View>
  );
};

// El papel es blanco con tinta negra también en modo oscuro.
const s = StyleSheet.create({
  papel: {
    width: "100%",
    maxWidth: 340,
    alignSelf: "center",
    backgroundColor: "#fffef8",
    paddingHorizontal: 16,
    paddingVertical: 22,
    borderWidth: 1,
    borderColor: "#e7e1d6",
  },
  texto: { fontFamily: "monospace", color: "#1a1a1a" },
  negrita: { fontWeight: "700" },
});

export default TicketPreview;
