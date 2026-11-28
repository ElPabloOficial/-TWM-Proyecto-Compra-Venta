import { pedir } from './apiClient';
import { authService } from './authService';

// "987654321" -> "+56 9 8765 4321"
const formatearTelefono = (numero) => {
    const d = String(numero ?? '').replace(/\D/g, '');
    return d.length === 9 ? `+56 ${d[0]} ${d.slice(1, 5)} ${d.slice(5)}` : d;
};

// Convierte la respuesta de la API al formato que usa ProfileConfigCard.
// El rol dual de la base de datos ("ambos") se trata como "vendedor", igual que en authService.
const adaptarDireccion = (d) => ({
    calle: d?.calle ?? '',
    numero: d?.numero != null ? String(d.numero) : '',
    pasaje: d?.pasaje ?? '',
    sector: d?.sector ?? '',
    descripcion: d?.descripcion ?? '',
    region: d?.region ?? '',
    provincia: d?.provincia ?? '',
    idComuna: d?.id_comuna != null ? String(d.id_comuna) : '',
});

const adaptarEmpresa = (e) => ({
    rut: e.rut ?? '',
    nombre: e.nombre ?? '',
    giro: e.giro ?? '',
    paginaWeb: e.paginaweb ?? '',
    direccionLocal: e.direccionlocal ?? '',
    direccion: adaptarDireccion(e.direccion),
    telefonos: (e.telefonos ?? []).map(formatearTelefono),
});

const adaptarPerfil = (p) => ({
    name: p.nombre ?? '',
    rut: p.rut ?? '',
    role: p.tipousuario === 'ambos' ? 'vendedor' : p.tipousuario,
    telefonos: (p.telefonos ?? []).map(formatearTelefono),
    correo: p.correo ?? '',
    fechaNacimiento: p.fechanacimiento ? String(p.fechanacimiento).slice(0, 10) : '',
    // Compatibilidad: primera empresa (campos planos)
    rutEmpresa: p.empresa?.rut ?? '',
    nombreEmpresa: p.empresa?.nombre ?? '',
    giroComercial: p.empresa?.giro ?? '',
    paginaWeb: p.empresa?.paginaweb ?? '',
    direccionLocal: p.empresa?.direccionlocal ?? '',
    direccionEmpresa: adaptarDireccion(p.empresa?.direccion),
    telefonosEmpresa: (p.empresa?.telefonos ?? []).map(formatearTelefono),
    tieneEmpresa: Boolean(p.empresa),
    // Lista completa de empresas del vendedor
    empresas: (p.empresas ?? []).map(adaptarEmpresa),
    miembroDesde: p.fechacreacion ?? '',
    cantidadDirecciones: p.cantidadDirecciones ?? 0,
    descuentos: p.descuentos ?? [],
});

export async function obtenerPerfil() {
    return adaptarPerfil(await pedir('/perfil'));
}

// "esVendedor" decide si se mandan los datos de empresa (un cliente no tiene empresa)
export async function guardarPerfil(form, esVendedor) {
    const datos = await pedir('/perfil', {
        method: 'PUT',
        body: {
            nombre: form.nombre,
            fechanacimiento: form.fechaNacimiento || null,
            correo: form.correo,
            telefonos: form.telefonos,
            empresa: esVendedor
                ? {
                      rut: form.rutEmpresa,
                      nombre: form.nombreEmpresa,
                      giro: form.giroComercial,
                      paginaweb: form.paginaWeb,
                      telefonos: form.telefonosEmpresa,
                      direccion:
                          form.direccionEmpresa?.calle?.trim() && form.direccionEmpresa?.idComuna
                              ? {
                                    calle: form.direccionEmpresa.calle.trim(),
                                    numero: Number(form.direccionEmpresa.numero),
                                    pasaje: form.direccionEmpresa.pasaje?.trim() || '',
                                    sector: form.direccionEmpresa.sector?.trim() || '',
                                    descripcion: form.direccionEmpresa.descripcion?.trim() || '',
                                    id_comuna: Number(form.direccionEmpresa.idComuna),
                                }
                              : null,
                  }
                : null,
        },
    });
    return adaptarPerfil(datos);
}

// Convierte una cuenta de cliente en vendedor (PUT /perfil/vendedor). La API crea la empresa,
// cambia el tipo de cuenta y entrega un token nuevo con el rol de vendedor.
export async function convertirEnVendedor(empresa) {
    const datos = await pedir('/perfil/vendedor', {
        method: 'PUT',
        body: {
            rut: empresa.rut,
            nombre: empresa.nombre,
            giro: empresa.giro,
            paginaweb: empresa.paginaWeb,
            telefonos: empresa.telefonos ?? [],
            direccion: empresa.direccion ?? null,
        },
    });
    authService.setToken(datos.token);
    authService.actualizarUsuario({ role: 'vendedor', tipousuario: 'vendedor' });
    return adaptarPerfil(datos.perfil);
}

export async function cambiarClave({ claveActual, claveNueva }) {
    await pedir('/perfil/clave', { method: 'PUT', body: { claveActual, claveNueva } });
}

// Agrega otra empresa al vendedor (POST /perfil/empresas)
export async function agregarEmpresa(empresa) {
    const datos = await pedir('/perfil/empresas', {
        method: 'POST',
        body: {
            rut: empresa.rut,
            nombre: empresa.nombre,
            giro: empresa.giro,
            paginaweb: empresa.paginaWeb,
            telefonos: empresa.telefonos ?? [],
            direccion: empresa.direccion ?? null,
        },
    });
    return adaptarPerfil(datos);
}

// Desvincula una empresa del vendedor (DELETE /perfil/empresas/{rut})
export async function eliminarEmpresa(rutEmpresa) {
    const datos = await pedir(`/perfil/empresas/${encodeURIComponent(rutEmpresa)}`, {
        method: 'DELETE',
    });
    return adaptarPerfil(datos);
}