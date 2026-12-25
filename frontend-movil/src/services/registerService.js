import { pedir } from './apiClient';

// BACKEND: GET /api/comunas (ComunasController.GetComunas - público)
// Devuelve [{ id, nombre, provincia, region }]
export async function obtenerComunas() {
  const datos = await pedir('/comunas');
  return Array.isArray(datos) ? datos : [];
}

// BACKEND: POST /api/usuarios (UsuariosController.CreateUsuario - público)
// Crea el usuario base (rut, nombre, clave, fechanacimiento, tipousuario)
export async function registrarUsuario({
  rut,
  nombre,
  clave,
  fechanacimiento,
  tipousuario,
}) {
  return pedir('/usuarios', {
    method: 'POST',
    body: {
      rut,
      nombre,
      clave,
      fechanacimiento,
      tipousuario,
    },
  });
}

// BACKEND: PUT /api/perfil (PerfilController.ActualizarPerfil - requiere JWT)
// Guarda correo, teléfono, dirección y la primera empresa (si es vendedor)
export async function guardarPerfilRegistro(token, body) {
  return pedir('/perfil', {
    method: 'PUT',
    token,
    body,
  });
}

// BACKEND: POST /api/perfil/empresas (PerfilController.AgregarEmpresa - requiere JWT)
// Agrega empresas adicionales para el vendedor
export async function agregarEmpresaRegistro(token, empresa) {
  return pedir('/perfil/empresas', {
    method: 'POST',
    token,
    body: empresa,
  });
}
