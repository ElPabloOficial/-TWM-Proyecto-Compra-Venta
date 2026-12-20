import AsyncStorage from '@react-native-async-storage/async-storage';
import type { User } from '../types';
import { API_URL, pedir, setAuthToken } from './apiClient';
import { limpiarRut } from './format';

const KEY_TOKEN = 'ahorraton_auth_token';
const KEY_USER = 'ahorraton_auth_user';

interface ApiUsuario {
  rut: string;
  nombre: string;
  tipousuario: string;
  fechanacimiento?: string | null;
}

interface LoginResponseBody {
  message?: string;
  data?: {
    token?: string;
    usuario?: ApiUsuario;
  };
}

export interface SessionData {
  token: string | null;
  user: User | null;
}

const adaptarUsuario = (u: ApiUsuario): User => ({
  id: u.rut,
  name: u.nombre,
  rut: u.rut,
  role: u.tipousuario === 'ambos' ? 'vendedor' : u.tipousuario,
  tipousuario: u.tipousuario,
  fechanacimiento: u.fechanacimiento,
});

// Restaura JWT y datos básicos guardados en el dispositivo
export async function cargarSesionGuardada(): Promise<SessionData> {
  try {
    const [token, userJson] = await Promise.all([
      AsyncStorage.getItem(KEY_TOKEN),
      AsyncStorage.getItem(KEY_USER),
    ]);
    if (!token || !userJson) {
      setAuthToken(null);
      return { token: null, user: null };
    }
    const user = JSON.parse(userJson) as User;
    setAuthToken(token);
    return { token, user };
  } catch {
    setAuthToken(null);
    return { token: null, user: null };
  }
}

// BACKEND: POST /api/usuarios/login (UsuariosController.Login)
// Envía { rut, clave } y recibe { token, usuario }. El token dura 2 horas.
export async function iniciarSesion(
  rut: string,
  clave: string
): Promise<{ token: string; user: User }> {
  const rutLimpio = limpiarRut(rut);

  let respuesta: Response;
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

  const cuerpo = (await respuesta.json().catch(() => null)) as LoginResponseBody | null;

  if (respuesta.status === 401) {
    throw new Error('RUT o contraseña inválida.');
  }

  if (!respuesta.ok || !cuerpo?.data?.token || !cuerpo.data.usuario) {
    throw new Error(cuerpo?.message ?? 'No se pudo iniciar sesión.');
  }

  const token = cuerpo.data.token;
  const user = adaptarUsuario(cuerpo.data.usuario);

  setAuthToken(token);
  await Promise.all([
    AsyncStorage.setItem(KEY_TOKEN, token),
    AsyncStorage.setItem(KEY_USER, JSON.stringify(user)),
  ]);

  return { token, user };
}

// BACKEND: POST /api/usuarios/logout (requiere JWT)
export async function cerrarSesion(token: string | null): Promise<void> {
  if (token) {
    await pedir('/usuarios/logout', { method: 'POST', token }).catch(() => null);
  }
  setAuthToken(null);
  await Promise.all([
    AsyncStorage.removeItem(KEY_TOKEN),
    AsyncStorage.removeItem(KEY_USER),
  ]);
}

export async function limpiarSesionLocal(): Promise<void> {
  setAuthToken(null);
  await Promise.all([
    AsyncStorage.removeItem(KEY_TOKEN),
    AsyncStorage.removeItem(KEY_USER),
  ]);
}
