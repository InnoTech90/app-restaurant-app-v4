import AsyncStorage from "@react-native-async-storage/async-storage";
import { deviceApi, getDeviceAuthHeaders } from "./deviceApi";

/**
 * El backend agrega `X-Branch-Version: <updated_at sucursal>-<updated_at negocio>`
 * a toda respuesta de la tablet (BranchVersionInterceptor en DevicesController).
 * Si cambió respecto a la guardada, se baja `/devices/general` y se actualizan
 * solo sucursal, negocio, logo y ticket. Así lo que se edita en el panel
 * llegan a la tablet sin "Sincronización general".
 */
export const VERSION_SUCURSAL_KEY = "versionSucursal";
const HEADER = "x-branch-version";
// Se antepone a la versión guardada. Súbelo cuando la app empiece a guardar un
// dato nuevo de la sucursal: obliga a bajarlo una vez tras actualizar el APK.
const FORMATO = "ticket1:";

let actualizando = false;

export const leerVersionDeRespuesta = (response) => {
  const headers = response?.headers;
  if (!headers) return null;
  const valor =
    typeof headers.get === "function" ? headers.get(HEADER) : headers[HEADER];
  const texto = String(valor ?? "").trim();
  return texto || null;
};

export async function revisarVersionSucursal(version) {
  if (!version || actualizando) return;
  try {
    const guardada = await AsyncStorage.getItem(VERSION_SUCURSAL_KEY);
    if (guardada === FORMATO + version) return;
    if (!guardada) {
      // Primera vez (recién iniciada la sesión): los datos ya son los actuales.
      await AsyncStorage.setItem(VERSION_SUCURSAL_KEY, FORMATO + version);
      return;
    }
    actualizando = true;
    const headers = await getDeviceAuthHeaders();
    const response = await deviceApi.get("/devices/general", { headers });
    // Import diferido: PantallaDeCarga/database importa módulos de UI.
    const { Database } = await import(
      "../../screens/(auth)/PantallaDeCarga/database"
    );
    await Database.actualizarSucursalYNegocio(response.data);
    await AsyncStorage.setItem(VERSION_SUCURSAL_KEY, FORMATO + version);
  } catch (error) {
    // Sin internet o error: se reintenta con la siguiente respuesta.
    console.warn("No se pudo actualizar sucursal/negocio:", error?.message);
  } finally {
    actualizando = false;
  }
}

deviceApi.interceptors.response.use((response) => {
  const version = leerVersionDeRespuesta(response);
  if (version) revisarVersionSucursal(version);
  return response;
});
