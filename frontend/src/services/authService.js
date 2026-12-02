// Inicio de sesión contra la API (.NET): POST /usuarios/login (LoginDto) y luego JWT (Bearer).

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:5097/api';

// "12.345.678-k" -> "12345678-K" (así se guardan los RUT en la base de datos)
export const limpiarRut = (rut) => String(rut).replace(/[.\s]/g, '').toUpperCase();

// Convierte el usuario que entrega la API al formato que ya usa la aplicación.
// El rol dual de la base de datos ("ambos") se trata como "vendedor", porque ese
// usuario ve todo lo del cliente y además el panel de vendedor.
const adaptarUsuario = (u) => ({
    id: u.rut,
    name: u.nombre,
    rut: u.rut,
    role: u.tipousuario === 'ambos' ? 'vendedor' : u.tipousuario,
    tipousuario: u.tipousuario,
    fechanacimiento: u.fechanacimiento,
});

export const authService = {
    async login(rut, password) {
        const rutLimpio = limpiarRut(rut);
    console.log(`[authService] login() "${rutLimpio}"`);

        let respuesta;
        try {
            respuesta = await fetch(`${API_URL}/usuarios/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ rut: rutLimpio, clave: password }),
            });
        } catch {
            // fetch solo rechaza ante fallos de red: servidor apagado, URL mal escrita o CORS
            console.warn('[authService] No se pudo contactar a la API en', API_URL);
            throw new Error('No se pudo conectar con el servidor. Revisa que la API esté encendida.');
        }

        const cuerpo = await respuesta.json().catch(() => null);

        // Cuando la clave o el RUT no coinciden, la API responde 401
        if (respuesta.status === 401) {
            console.warn(`[authService] Inicio fallido: RUT o contraseña inválida para "${rutLimpio}"`);
            throw new Error('RUT o contraseña inválida');
        }

        if (!respuesta.ok) {
            console.warn('[authService] La API respondió con error:', respuesta.status, cuerpo);
            throw new Error(cuerpo?.message ?? `No se pudo iniciar sesión (error ${respuesta.status} de la API; revisa la terminal donde corre).`);
        }

        const token = cuerpo.data.token;

        const user = adaptarUsuario(cuerpo.data.usuario);
    console.log('[authService] Usuario autenticado exitosamente:', user);

        localStorage.setItem('authToken', token);
        localStorage.setItem('user', JSON.stringify(user));

        return { user, token };
    },

    async logout() {
        console.log('[authService] logout()');
        const token = localStorage.getItem('authToken');
        if (token) {
            try {
                await fetch(`${API_URL}/usuarios/logout`, {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${token}` },
                });
            } catch {
                // Si la API no responde, igual se cierra la sesión local
            }
        }
        localStorage.removeItem('authToken');
        localStorage.removeItem('user');
        window.dispatchEvent(new Event('sesion-cerrada'));
    },

    // Cierra la sesión sin que el usuario lo pida (token vencido o API sin conexión).
    // Avisa a la app con el evento "sesion-cerrada" para que se actualice sola.
    // Devuelve true si había una sesión que cerrar.
    cerrarSesionAutomatica(motivo) {
        if (!localStorage.getItem('authToken') && !localStorage.getItem('user')) return false;
        console.warn('[authService] Sesión cerrada automáticamente:', motivo);
        localStorage.removeItem('authToken');
        localStorage.removeItem('user');
        window.dispatchEvent(new Event('sesion-cerrada'));
        return true;
    },

    getCurrentUser() {
        const userStr = localStorage.getItem('user');
        return userStr ? JSON.parse(userStr) : null;
    },

    // true si el usuario con sesión iniciada es administrador.
    // "tipousuario" viene de la base de datos ('admin' o 'administrador'); las sesiones
    // guardadas antes de agregarlo solo tienen "role".
    esAdmin() {
        const usuario = authService.getCurrentUser();
        const tipo = String(usuario?.tipousuario ?? usuario?.role ?? '').trim().toLowerCase();
        return ['admin', 'administrador'].includes(tipo);
    },

    // Reemplaza el JWT guardado (por ejemplo, el nuevo token con el rol actualizado al pasar de
    // cliente a vendedor; con el token anterior la API seguiría tratando la cuenta como cliente).
    setToken(token) {
        localStorage.setItem('authToken', token);
    },

    // Actualiza datos del usuario guardado en la sesión (p. ej. el nombre tras editar el perfil)
    // sin tener que volver a iniciar sesión.
    actualizarUsuario(cambios) {
        const actual = authService.getCurrentUser();
        if (!actual) return;
        localStorage.setItem('user', JSON.stringify({ ...actual, ...cambios }));
    },

    // JWT que entregó la API al iniciar sesión (dura 2 horas)
    getToken() {
        return localStorage.getItem('authToken');
    },

    // Encabezado para las rutas protegidas de la API:
    //   fetch(url, { headers: { ...authService.getAuthHeader() } })
    getAuthHeader() {
        const token = localStorage.getItem('authToken');
        return token ? { Authorization: `Bearer ${token}` } : {};
    },
};