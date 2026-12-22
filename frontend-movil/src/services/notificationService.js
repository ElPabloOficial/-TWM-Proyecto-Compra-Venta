import AsyncStorage from '@react-native-async-storage/async-storage';
import { pedir } from './apiClient';

const MAX_LEIDAS = 500;
const claveLeidas = (rut) => `ahorraton_notif_leidas_${rut}`;

// BACKEND: GET /api/notificaciones (NotificacionesController [Authorize])
export async function listarNotificaciones() {
  const datos = await pedir('/notificaciones');
  return Array.isArray(datos) ? datos : [];
}

// La BD no guarda estado "leída", así que se recuerda localmente por RUT (igual que en la web)
export async function obtenerLeidas(rut) {
  if (!rut) return new Set();
  try {
    const raw = await AsyncStorage.getItem(claveLeidas(rut));
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

export async function guardarLeidas(rut, ids) {
  if (!rut) return;
  try {
    await AsyncStorage.setItem(
      claveLeidas(rut),
      JSON.stringify([...ids].slice(-MAX_LEIDAS))
    );
  } catch {
    // sin almacenamiento disponible
  }
}
