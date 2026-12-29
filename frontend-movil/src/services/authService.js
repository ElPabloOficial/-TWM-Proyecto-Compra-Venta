import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL, pedir, setAuthToken } from './apiClient';
import { limpiarRut } from './format';

const KEY_TOKEN = 'ahorraton_auth_token';
const KEY_USER = 'ahorraton_auth_user';
const KEY_REMEMBER_RUT = 'ahorraton_remember_rut';
const KEY_REMEMBER_ENABLED = 'ahorraton_remember_enabled';

const BASE64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function decodificarBase64Url(input) {
  let str = String(input ?? '').replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) str += '=';

  let output = '';
  for (let i = 0; i < str.length; i += 4) {
    const c1 = BASE64_CHARS.indexOf(str[i]);
    const c2 = BASE64_CHARS.indexOf(str[i + 1]);
    const c3 = str[i + 2] === '=' ? -1 : BASE64_CHARS.indexOf(str[i + 2]);
    const c4 = str[i + 3] === '=' ? -1 : BASE64_CHARS.indexOf(str[i + 3]);
    if (c1 < 0 || c2 < 0) return '';
    output += String.fromCharCode((c1 << 2) | (c2 >> 4));
    if (c3 >= 0) output += String.fromCharCode(((c2 & 15) << 4) | (c3 >> 2));
    if (c4 >= 0) output += String.fromCharCode(((c3 & 3) << 6) | c4);
  }
  return output;
}

// Verifica si el JWT ya venció localmente (evita disparar 401 al reabrir la app)
function tokenEstaVencido(token) {
  try {
    const partes = String(token ?? '').split('.');
    if (partes.length < 2) return true;
    const payload = JSON.parse(decodificarBase64Url(partes[1]));
    if (typeof payload?.exp !== 'number') return false;
    return Date.now() >= payload.exp * 1000;
  } catch {
    return true;
  }
}

// Lee la preferencia "Recuérdame" y el último RUT guardado
export async function cargarRutRecordado() {
  try {
    const [enabled, rut] = await Promise.all([
      AsyncStorage.getItem(KEY_REMEMBER_ENABLED),
      AsyncStorage.getItem(KEY_REMEMBER_RUT),
    ]);
    const remember = enabled !== 'false';
    return { remember, rut: remember && rut ? rut : '' };
  } catch {
    return { remember: true, rut: '' };
  }
}

const adaptarUsuario = (u) => ({
  id: u.rut,
  name: u.nombre,
  rut: u.rut,
  role: u.tipousuario === 'ambos' ? 'vendedor' : u.tipousuario,
  tipousuario: u.tipousuario,
  fechanacimiento: u.fechanacimiento,
});

// Solo actualizar el dispositivo si el usuario eligió «Recuérdame».
export async function actualizarSesionGuardada(tokenAnterior, token, user) {
  if (await AsyncStorage.getItem(KEY_TOKEN) !== tokenAnterior) return;
  await AsyncStorage.multiSet([
    [KEY_TOKEN, token],
    [KEY_USER, JSON.stringify(user)],
  ]);
}

// Restaura JWT y datos básicos guardados en el dispositivo (valida que el JWT siga vigente)
export async function cargarSesionGuardada() {
  try {
    const [token, userJson] = await Promise.all([
      AsyncStorage.getItem(KEY_TOKEN),
      AsyncStorage.getItem(KEY_USER),
    ]);
    if (!token || !userJson) {
      setAuthToken(null);
      return { token: null, user: null };
    }
    if (tokenEstaVencido(token)) {
      await limpiarSesionLocal();
      return { token: null, user: null };
    }
    const user = JSON.parse(userJson);
    setAuthToken(token);
    return { token, user };
  } catch {
    setAuthToken(null);
    return { token: null, user: null };
  }
}

// BACKEND: POST /api/usuarios/login (UsuariosController.Login)
// Envía { rut, clave } y recibe { token, usuario }. El token dura 2 horas.
export async function iniciarSesion(rut, clave, remember = true) {
  const rutLimpio = limpiarRut(rut);

  let respuesta;
  try {
    respuesta = await fetch(`${API_URL}/usuarios/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rut: rutLimpio, clave }),
    });
  } catch {
    throw new Error(
      `No se pudo conectar con la API en ${API_URL}. Revisa que el backend esté encendido.`
    );
  }

  const cuerpo = await respuesta.json().catch(() => null);

  if (respuesta.status === 401) {
    throw new Error('RUT o contraseña inválida.');
  }

  if (!respuesta.ok || !cuerpo?.data?.token) {
    throw new Error(cuerpo?.message ?? 'No se pudo iniciar sesión.');
  }

  const token = cuerpo.data.token;
  const user = adaptarUsuario(cuerpo.data.usuario);

  setAuthToken(token);
  if (remember) {
    await Promise.all([
      AsyncStorage.setItem(KEY_TOKEN, token),
      AsyncStorage.setItem(KEY_USER, JSON.stringify(user)),
      AsyncStorage.setItem(KEY_REMEMBER_ENABLED, 'true'),
      AsyncStorage.setItem(KEY_REMEMBER_RUT, rutLimpio),
    ]);
  } else {
    await Promise.all([
      AsyncStorage.removeItem(KEY_TOKEN),
      AsyncStorage.removeItem(KEY_USER),
      AsyncStorage.setItem(KEY_REMEMBER_ENABLED, 'false'),
      AsyncStorage.removeItem(KEY_REMEMBER_RUT),
    ]);
  }

  return { token, user };
}

// BACKEND: POST /api/usuarios/logout (requiere JWT)
export async function cerrarSesion(token) {
  if (token) {
    await pedir('/usuarios/logout', { method: 'POST', token }).catch(() => null);
  }
  setAuthToken(null);
  await Promise.all([
    AsyncStorage.removeItem(KEY_TOKEN),
    AsyncStorage.removeItem(KEY_USER),
  ]);
}

export async function limpiarSesionLocal() {
  setAuthToken(null);
  await Promise.all([
    AsyncStorage.removeItem(KEY_TOKEN),
    AsyncStorage.removeItem(KEY_USER),
  ]);
}
