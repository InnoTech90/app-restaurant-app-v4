import { Platform } from "react-native";
import { isRunningInExpoGo } from "expo";
import * as Device from "expo-device";
import Constants from "expo-constants";
import { integracionPedidosEnLinea } from "../../screens/(auth)/PedidoEnLinea/integracion";

let Notifications = null;
let handlerReady = false;

const loadNotifications = () => {
  if (Notifications) return Notifications;
  try {
    Notifications = require("expo-notifications");
  } catch (error) {
    console.warn("expo-notifications no disponible:", error?.message ?? error);
    Notifications = null;
  }
  return Notifications;
};

const ensureHandler = () => {
  if (handlerReady) return;
  const mod = loadNotifications();
  if (!mod?.setNotificationHandler) return;
  mod.setNotificationHandler({
    handleNotification: async (notification) => {
      // Con la app abierta el pedido ya se anuncia con AlertaPedidoEnLinea.
      const esPedido =
        notification?.request?.content?.data?.type === "digital_order";
      return {
        shouldShowAlert: !esPedido,
        shouldPlaySound: !esPedido,
        shouldSetBadge: true,
        shouldShowBanner: !esPedido,
        shouldShowList: true,
      };
    },
  });
  handlerReady = true;
};

const puedeUsarPushRemotas = () => {
  if (isRunningInExpoGo()) return false;
  if (!Device.isDevice) return false;
  return Boolean(loadNotifications());
};

/** Permiso y canal de Android. Devuelve si se pueden mostrar notificaciones. */
async function prepararNotificaciones() {
  if (isRunningInExpoGo()) return false;
  const mod = loadNotifications();
  if (!mod) return false;
  ensureHandler();

  if (Platform.OS === "android") {
    // Antes de pedir permiso: Android 13+ no muestra el diálogo sin un canal.
    await mod.setNotificationChannelAsync("digital-orders", {
      name: "Pedidos en línea",
      importance: mod.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#1D4ED8",
    });
  }

  const { status } = await mod.getPermissionsAsync();
  if (status === "granted") return true;
  return (await mod.requestPermissionsAsync()).status === "granted";
}

/**
 * Notificación del sistema para un pedido que llegó por el socket con la app
 * minimizada. No depende de Firebase.
 */
export async function notificarPedidoEnSegundoPlano(order) {
  const mod = isRunningInExpoGo() ? null : loadNotifications();
  if (!mod || !order?.id) return;
  await mod.scheduleNotificationAsync({
    identifier: `pedido-${order.id}`,
    content: {
      title: "Nuevo pedido en línea",
      body: `${order.customerName} · $${Number(order.total || 0).toFixed(2)}`,
      data: { type: "digital_order", orderId: order.id },
      sound: "default",
    },
    trigger: Platform.OS === "android" ? { channelId: "digital-orders" } : null,
  });
}

export async function registerDigitalOrderPushToken() {
  if (!(await prepararNotificaciones())) return null;
  if (!puedeUsarPushRemotas()) return null;

  const mod = loadNotifications();
  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ||
    Constants.easConfig?.projectId;

  const tokenResponse = await mod.getExpoPushTokenAsync(
    projectId ? { projectId } : undefined,
  );

  const token = tokenResponse?.data;
  if (!token) return null;

  await integracionPedidosEnLinea.registrarPushToken(
    token,
    Platform.OS === "ios" ? "ios" : "android",
  );

  return token;
}

export function attachDigitalOrderNotificationListeners({
  onReceive,
  onRespond,
} = {}) {
  if (isRunningInExpoGo()) {
    return () => {};
  }

  const mod = loadNotifications();
  if (!mod?.addNotificationReceivedListener) {
    return () => {};
  }

  ensureHandler();

  const receivedSub = mod.addNotificationReceivedListener((notification) => {
    const data = notification?.request?.content?.data;
    if (data?.type === "digital_order" && typeof onReceive === "function") {
      onReceive(data);
    }
  });

  const responseSub = mod.addNotificationResponseReceivedListener(
    (response) => {
      const data = response?.notification?.request?.content?.data;
      if (data?.type === "digital_order" && typeof onRespond === "function") {
        onRespond(data);
      }
    },
  );

  return () => {
    receivedSub?.remove?.();
    responseSub?.remove?.();
  };
}
