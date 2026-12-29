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
// También soporta FormData para subir imágenes multipart sin pisar el boundary.
export async function pedir(ruta, { method = 'GET', body, token, timeoutMs = TIMEOUT_MS } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const bearer = token ?? tokenActual;
  const esFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  try {
    const respuesta = await fetch(`${API_URL}${ruta}`, {
      method,
      headers: {
        ...(esFormData ? {} : { 'Content-Type': 'application/json' }),
        ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
      },
      body: body !== undefined ? (esFormData ? body : JSON.stringify(body)) : undefined,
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

const FORMATOS_IMAGEN = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const MIME_POR_EXT = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

const MAX_BYTES_IMAGEN = 5 * 1024 * 1024;

// Normaliza y valida un asset devuelto por expo-image-picker según GuardarImagenAsync del backend
export function normalizarImagenSeleccionada(asset) {
  if (!asset?.uri) return { error: 'No se pudo leer la imagen seleccionada.' };
  if (asset.fileSize && asset.fileSize > MAX_BYTES_IMAGEN) {
    return { error: 'La imagen no puede superar los 5 MB.' };
  }

  const mimeRaw = String(asset.mimeType ?? '').toLowerCase();
  const nombreRaw = String(asset.fileName ?? asset.uri ?? '').split('?')[0];
  const extMatch = nombreRaw.match(/\.([a-z0-9]+)$/i);
  const extRaw = extMatch ? extMatch[1].toLowerCase() : '';

  let mimeType = mimeRaw === 'image/jpg' ? 'image/jpeg' : mimeRaw;
  let ext = FORMATOS_IMAGEN[mimeType] ?? '';

  if (!ext && MIME_POR_EXT[extRaw]) {
    mimeType = MIME_POR_EXT[extRaw];
    ext = `.${extRaw === 'jpeg' ? 'jpg' : extRaw}`;
  }

  if (!ext || !['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
    return { error: 'Formato no permitido. Usa JPG, PNG o WebP.' };
  }

  const baseName = nombreRaw.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, '') || 'imagen';
  return {
    asset: {
      uri: asset.uri,
      mimeType,
      fileName: `${baseName}${ext}`,
      file: asset.file ?? null,
    },
  };
}

// BACKEND: sube una imagen nueva a POST /api/productos/imagen o /api/servicios/imagen
// y devuelve la ruta relativa guardada por el servidor (/uploads/...).
export async function resolverRutaImagen(endpoint, imagen, rutaAnterior = null) {
  if (!imagen) return null;

  if (typeof imagen === 'object' && imagen.uri) {
    const fd = new FormData();

    if (Platform.OS === 'web') {
      let archivo = imagen.file;
      if (!archivo) {
        const resp = await fetch(imagen.uri);
        const blob = await resp.blob();
        if (blob.size > MAX_BYTES_IMAGEN) {
          throw new Error('La imagen no puede superar los 5 MB.');
        }
        archivo = new File([blob], imagen.fileName || 'imagen.jpg', {
          type: imagen.mimeType || blob.type || 'image/jpeg',
        });
      }
      fd.append('imagen', archivo);
    } else {
      fd.append('imagen', {
        uri: imagen.uri,
        name: imagen.fileName || 'imagen.jpg',
        type: imagen.mimeType || 'image/jpeg',
      });
    }

    const res = await pedir(endpoint, { method: 'POST', body: fd, timeoutMs: 30000 });
    return res?.ruta ?? null;
  }

  if (typeof imagen === 'string' && imagen.trim()) {
    if (rutaAnterior) return rutaAnterior;
    const base = API_URL.replace(/\/api\/?$/, '');
    return imagen.startsWith(base) ? imagen.slice(base.length) : imagen;
  }

  return null;
}
