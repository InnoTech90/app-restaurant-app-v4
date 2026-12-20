import { Stack } from "expo-router";
import { color } from "../../../utils/theme";

const opciones = { headerShown: false, animation: "none" };

export default function PedidoEnLineaLayout() {
  return (
    <Stack screenOptions={{ contentStyle: { backgroundColor: color.background } }}>
      <Stack.Screen name="index" options={opciones} />
      <Stack.Screen name="Comanda/index" options={opciones} />
      <Stack.Screen name="Pago/index" options={opciones} />
    </Stack>
  );
}
