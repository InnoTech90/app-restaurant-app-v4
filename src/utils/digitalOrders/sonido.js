import { Vibration } from "react-native";

let reproductor = null;

const obtenerReproductor = () => {
  if (reproductor) return reproductor;
  // Import diferido: un binario sin expo-audio sigue funcionando, sin sonido.
  const { createAudioPlayer, setAudioModeAsync } = require("expo-audio");
  setAudioModeAsync({
    playsInSilentMode: true,
    interruptionMode: "duckOthers",
  }).catch(() => {});
  reproductor = createAudioPlayer(
    require("../../assets/sounds/pedido_en_linea.wav"),
  );
  reproductor.loop = true;
  return reproductor;
};

/** Suena en repetición hasta `detenerSonidoPedido`. */
export function iniciarSonidoPedido() {
  Vibration.vibrate([0, 400, 200, 400]);
  try {
    obtenerReproductor().play();
  } catch (error) {
    console.warn("No se pudo reproducir el sonido del pedido:", error?.message);
  }
}

export function detenerSonidoPedido() {
  Vibration.cancel();
  if (!reproductor) return;
  try {
    reproductor.pause();
    reproductor.seekTo(0).catch(() => {});
  } catch {
    reproductor = null;
  }
}
