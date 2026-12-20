import AsyncStorage from '@react-native-async-storage/async-storage';
import type { NotificationItem } from '../types';
import { pedir } from './apiClient';

const MAX_LEIDAS = 500;
const claveLeidas = (rut: string): string => `ahorraton_notif_leidas_${rut}`;

// BACKEND: GET /api/notificaciones (NotificacionesController [Authorize])
export async function listarNotificaciones(): Promise<NotificationItem[]> {
  const datos = await pedir<NotificationItem[]>('/notificaciones');
  return Array.isArray(datos) ? datos : [];
}

// La BD no guarda estado "leída", así que se recuerda localmente por RUT (igual que en la web)
export async function obtenerLeidas(rut: string): Promise<Set<string>> {
  if (!rut) return new Set();
  try {
    const raw = await AsyncStorage.getItem(claveLeidas(rut));
    const parsed = raw ? (JSON.parse(raw) as string[]) : [];
    return new Set(parsed);
  } catch {
    return new Set();
  }
}

export async function guardarLeidas(rut: string, ids: Set<string>): Promise<void> {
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
