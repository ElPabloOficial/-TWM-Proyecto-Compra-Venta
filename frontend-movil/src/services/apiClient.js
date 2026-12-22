import { Platform } from 'react-native';

// BACKEND: URL base de la API REST en ASP.NET Core (/backend).
// En emulador Android se usa 10.0.2.2 para apuntar al PC host.
// En teléfono físico con Expo Go se lee EXPO_PUBLIC_API_URL desde .env (o .env.local).
const HOST_POR_DEFECTO =
  Platform.OS === 'android' ? 'http://10.0.2.2:5097' : 'http://localhost:5097';

export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? `${HOST_POR_DEFECTO}/api`;

const TIMEOUT_MS = 15000;

let tokenActual = null;
let onUnauthorizedCallback = null;

export function setAuthToken(token) {
  tokenActual = token || null;
}

export function getAuthToken() {
  return tokenActual;
}

export function setOnUnauthorized(callback) {
  onUnauthorizedCallback = callback;
}

// BACKEND: helper único para las peticiones HTTP hacia API_URL.
// Adjunta el JWT en Authorization: Bearer <token> y maneja errores 401/403.
export async function pedir(ruta, { method = 'GET', body, token, timeoutMs = TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const bearer = token ?? tokenActual;

  try {
    const respuesta = await fetch(`${API_URL}${ruta}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    if (respuesta.status === 401) {
      if (bearer && onUnauthorizedCallback) {
        onUnauthorizedCallback();
      }
      const err = new Error('Tu sesión no es válida. Vuelve a iniciar sesión.');
      err.status = 401;
      throw err;
    }

    if (respuesta.status === 403) {
      const err = new Error('No tienes permiso para realizar esta acción.');
      err.status = 403;
      throw err;
    }

    const cuerpo = await respuesta.json().catch(() => null);

    if (!respuesta.ok) {
      const detalle =
        Array.isArray(cuerpo?.errors) && cuerpo.errors.length
          ? ` (${cuerpo.errors.join(', ')})`
          : '';
      const err = new Error(
        (cuerpo?.message ?? cuerpo?.title ?? 'Error en el servidor.') + detalle
      );
      err.status = respuesta.status;
      throw err;
    }

    return cuerpo?.data;
  } catch (e) {
    if (e?.name === 'AbortError') {
      throw new Error('Tiempo de espera agotado al conectar con la API.');
    }
    throw e;
  } finally {
    clearTimeout(timeout);
  }
}

// Arma la URL pública de imágenes servidas por wwwroot del backend
export const urlImagen = (ruta) => {
  if (!ruta || typeof ruta !== 'string') return null;
  if (/^(https?:|data:|blob:)/i.test(ruta)) return ruta;
  if (/^(file:|[a-zA-Z]:[\\/]|\\\\)/i.test(ruta.trim())) return null;
  const base = API_URL.replace(/\/api\/?$/, '');
  return `${base}/${ruta.replace(/^\/+/, '')}`;
};
