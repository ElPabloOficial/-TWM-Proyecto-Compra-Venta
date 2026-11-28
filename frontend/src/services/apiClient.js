import { authService } from './authService';

export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:5097/api';
export const hoyLocal = () => new Date().toLocaleDateString('sv-SE');
export async function pedir(ruta, { method = 'GET', body } = {}) {
    const esFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    let respuesta;
    try {
        respuesta = await fetch(`${API_URL}${ruta}`, {
            method,
            headers: {
                ...(esFormData ? {} : { 'Content-Type': 'application/json' }),
                ...authService.getAuthHeader(),
            },
            body: body ? (esFormData ? body : JSON.stringify(body)) : undefined,
        });
    } catch {
        // Con sesión iniciada, se cierra sola para no dejar mensajes de "sin conexión" en pantalla
        const cerrada = authService.cerrarSesionAutomatica('sin conexión con la API');
        const error = new Error('No se pudo conectar con el servidor. Revisa que la API esté encendida.');
        error.sesionCerrada = cerrada;
        throw error;
    }
    if (respuesta.status === 401) {
        const cerrada = authService.cerrarSesionAutomatica('token vencido o inválido (401)');
        const error = new Error('Tu sesión no es válida. Vuelve a iniciar sesión.');
        error.sesionCerrada = cerrada;
        throw error;
    }
    if (respuesta.status === 403) throw new Error('No tienes permiso para modificar este elemento.');

    const cuerpo = await respuesta.json().catch(() => null);

    if (!respuesta.ok) {
        const detalle = Array.isArray(cuerpo?.errors) && cuerpo.errors.length ? ` (${cuerpo.errors.join(', ')})` : '';
        throw new Error((cuerpo?.message ?? cuerpo?.title ?? 'Error en el servidor.') + detalle);
    }
    return cuerpo?.data;
}
export const leerJson = (valor) => {
    if (typeof valor !== 'string') return valor ?? {};
    try {
        return JSON.parse(valor);
    } catch {
        return {};
    }
};

export const urlImagen = (ruta) => {
    if (!ruta) return null;
    if (/^(https?:|data:|blob:)/i.test(ruta)) return ruta;
    const base = API_URL.replace(/\/api\/?$/, '');
    return `${base}/${String(ruta).replace(/^\/+/, '')}`;
};

export async function resolverRutaImagen(endpoint, imagen, rutaAnterior = null) {
    if (imagen instanceof File) {
        const fd = new FormData();
        fd.append('imagen', imagen);
        const res = await pedir(endpoint, { method: 'POST', body: fd });
        return res?.ruta ?? null;
    }
    if (typeof imagen === 'string' && imagen.trim()) {
        if (rutaAnterior) return rutaAnterior;
        const base = API_URL.replace(/\/api\/?$/, '');
        return imagen.startsWith(base) ? imagen.slice(base.length) : imagen;
    }
    return null;
}