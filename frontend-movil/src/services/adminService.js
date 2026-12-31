import { pedir } from './apiClient';

// Normaliza los datos recibidos desde el backend.
const aUsuarioTabla = (u) => {
  const tipo = String(u.tipo ?? '').trim().toLowerCase();

  const estadoRaw = String(u.estado ?? '').trim().toLowerCase();

  return {
    id: u.rut,
    rut: u.rut,
    nombre: u.nombre ?? '',
    correo: u.correo ?? '',

    tipo: tipo === 'admin'
      ? 'administrador'
      : tipo,

    estado: estadoRaw === 'activo' ? 'Activo' : 'Inactivo',

    fecha: u.registro
      ? String(u.registro).slice(0, 10)
      : '',

    fechaNacimiento: u.fechanacimiento
      ? String(u.fechanacimiento).slice(0, 10)
      : '',

    tieneRegistros: Boolean(u.tieneRegistros),
  };
};

// LISTAR USUARIOS
export async function listarUsuarios() {
  const datos = await pedir('/admin/usuarios');
  return (datos ?? []).map(aUsuarioTabla);
}

// CREAR USUARIO
export async function crearUsuario(datos) {
  const creado = await pedir('/admin/usuarios', {
    method: 'POST',
    body: {
      rut: datos.rut,
      nombre: datos.nombre,
      correo: datos.correo,
      clave: datos.clave,
      fechanacimiento: datos.fechaNacimiento,
      tipousuario: datos.tipo,
    },
  });

  return aUsuarioTabla(creado);
}

// ACTUALIZAR USUARIO
export async function actualizarUsuario(rut, datos) {
  const actualizado = await pedir(
    `/admin/usuarios/${encodeURIComponent(rut)}`,
    {
      method: 'PUT',
      body: {
        nombre: datos.nombre,
        correo: datos.correo,
        clave: datos.clave || null,
        fechanacimiento: datos.fechaNacimiento,
        tipousuario: datos.tipo,

        ...(datos.telefonos !== undefined
          ? { telefonos: datos.telefonos }
          : {}),

        ...(datos.direccion !== undefined
          ? { direccion: datos.direccion }
          : {}),

        ...(datos.empresa !== undefined
          ? { empresa: datos.empresa }
          : {}),
      },
    }
  );

  return aUsuarioTabla(actualizado);
}

// ELIMINAR USUARIO
export async function eliminarUsuario(rut) {
  await pedir(
    `/admin/usuarios/${encodeURIComponent(rut)}`,
    { method: 'DELETE' }
  );
}
