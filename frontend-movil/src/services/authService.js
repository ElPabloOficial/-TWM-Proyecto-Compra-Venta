import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL, pedir, setAuthToken } from './apiClient';
import { limpiarRut } from './format';

const KEY_TOKEN = 'ahorraton_auth_token';
const KEY_USER = 'ahorraton_auth_user';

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

// Restaura JWT y datos básicos guardados en el dispositivo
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
    ]);
  } else {
    await Promise.all([
      AsyncStorage.removeItem(KEY_TOKEN),
      AsyncStorage.removeItem(KEY_USER),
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
