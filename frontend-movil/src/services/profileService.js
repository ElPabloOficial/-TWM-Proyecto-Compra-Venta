import { pedir } from './apiClient';
import { formatearRut, isValidRut, limpiarRut } from './format';
import {
  ddmmaaaaAISO, esCorreoValido, esNombreValido, esTelefonoValido,
  esUrlValida, hoyISO, telefonoADigitos,
} from './validaciones';

export const obtenerPerfil = () => pedir('/perfil');
export const guardarPerfil = (body) => pedir('/perfil', { method: 'PUT', body });
export const cambiarClave = (claveActual, claveNueva) =>
  pedir('/perfil/clave', { method: 'PUT', body: { claveActual, claveNueva } });
export const activarVendedor = (body) => pedir('/perfil/vendedor', { method: 'PUT', body });
export const agregarEmpresa = (body) => pedir('/perfil/empresas', { method: 'POST', body });
export const quitarEmpresa = (rut) =>
  pedir('/perfil/empresas/' + encodeURIComponent(limpiarRut(rut)), { method: 'DELETE' });

// Las fechas de la API son DateOnly. Convertirlas sin aplicar zona horaria.
export function fechaLocal(fecha) {
  return fecha ? fecha.slice(0, 10).split('-').reverse().join('/') : '';
}

const telefonosIniciales = (lista) => lista?.length ? lista.map(telefonoADigitos) : [''];

export function datosPersonales(perfil) {
  return {
    nombre: perfil.nombre ?? '',
    fecha: fechaLocal(perfil.fechanacimiento),
    correo: perfil.correo ?? '',
    telefonos: telefonosIniciales(perfil.telefonos),
  };
}

function validarTelefonos(lista) {
  const numeros = lista.filter(Boolean);
  if (numeros.length > 5 || numeros.some((n) => !esTelefonoValido(n))) {
    throw new Error('Puedes ingresar hasta cinco teléfonos de 9 dígitos.');
  }
  if (new Set(numeros).size !== numeros.length) throw new Error('Hay teléfonos repetidos.');
  return numeros;
}

export function prepararPerfil(form, original) {
  const nombre = form.nombre.trim();
  const correo = form.correo ?? '';
  const fechanacimiento = ddmmaaaaAISO(form.fecha);
  if (!esNombreValido(nombre)) throw new Error('Escribe tu nombre con al menos 3 letras.');
  if (correo && !esCorreoValido(correo)) throw new Error('Revisa tu correo electrónico (no uses espacios ni símbolos inválidos).');
  if (original.correo && !correo) throw new Error('Para reemplazar tu correo, ingresa uno nuevo.');
  if (original.fechanacimiento || form.fecha) {
    if (!fechanacimiento || fechanacimiento < '1940-01-01' || fechanacimiento > hoyISO()) {
      throw new Error('Ingresa una fecha válida entre el 01/01/1940 y hoy.');
    }
  }
  return { nombre, correo, fechanacimiento, telefonos: validarTelefonos(form.telefonos) };
}

export function validarClave({ actual, nueva, repetir }) {
  if (!actual) throw new Error('Ingresa tu contraseña actual.');
  if (nueva.length < 8 || nueva.length > 72 || /\s/.test(nueva)) {
    throw new Error('Usa entre 8 y 72 caracteres sin espacios.');
  }
  if (actual === nueva) throw new Error('Elige una contraseña distinta de la actual.');
  if (nueva !== repetir) throw new Error('Las contraseñas nuevas no coinciden.');
}

export function datosEmpresa(empresa = {}) {
  const dir = empresa.direccion;
  return {
    rut: formatearRut(empresa.rut), nombre: empresa.nombre ?? '',
    giro: empresa.giro ?? '', paginaweb: empresa.paginaweb ?? '',
    telefonos: telefonosIniciales(empresa.telefonos),
    calle: dir?.calle ?? '', numero: String(dir?.numero ?? ''), id_comuna: dir?.id_comuna ?? '',
    pasaje: dir?.pasaje ?? '', sector: dir?.sector ?? '', descripcion: dir?.descripcion ?? '',
  };
}

export function prepararEmpresa(form, editar = false) {
  const rut = limpiarRut(form.rut);
  const nombre = form.nombre.trim();
  if (!editar && (!isValidRut(form.rut) || !/^\d{7,8}-[0-9K]$/.test(rut))) {
    throw new Error('Revisa el RUT de la empresa.');
  }
  if (!nombre) throw new Error('Ingresa el nombre de la empresa.');
  const paginaweb = form.paginaweb.trim();
  if (paginaweb && !esUrlValida(paginaweb)) throw new Error('La página debe comenzar con https:// o http://.');
  const calle = form.calle.trim();
  let direccion = null;
  if (calle || form.numero || form.id_comuna || form.pasaje || form.sector || form.descripcion) {
    if (!calle || !Number(form.numero) || !form.id_comuna) {
      throw new Error('Completa la calle, el número y la comuna del local.');
    }
    direccion = {
      calle, numero: Number(form.numero), id_comuna: Number(form.id_comuna),
      pasaje: form.pasaje.trim(), sector: form.sector.trim(), descripcion: form.descripcion.trim(),
    };
  }
  return { rut, nombre, giro: form.giro.trim(), paginaweb, telefonos: validarTelefonos(form.telefonos), direccion };
}
