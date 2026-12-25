// Validaciones portadas desde frontend/src/services/validaciones.js

export const soloLetras = (texto, max = 100) =>
  String(texto ?? '')
    .replace(/[^\p{L}\s'-]/gu, '')
    .replace(/^\s+/, '')
    .replace(/\s{2,}/g, ' ')
    .slice(0, max);

export const soloDigitos = (texto, max) =>
  String(texto ?? '')
    .replace(/\D/g, '')
    .slice(0, max);

export const esNombreValido = (texto) => {
  const t = String(texto ?? '').trim();
  return t.length >= 3 && /^[\p{L}][\p{L}\s'-]*$/u.test(t);
};

export const esCorreoValido = (texto) => {
  const t = String(texto ?? '').trim();
  return t.length <= 100 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t);
};

// Teléfono chileno: 9 dígitos sin empezar en 0 (ej. 912345678 celular o 212345678 fijo).
// Coincide con CHECK (Numero >= 99999999) de la BD, que guarda el número sin el +56.
export const esTelefonoValido = (texto) => /^[1-9]\d{8}$/.test(String(texto ?? ''));

// Un teléfono escrito o pegado como "+56 9 8765 4321" se lleva a sus 9 dígitos: "987654321".
export const telefonoADigitos = (texto) => {
  const d = String(texto ?? '').replace(/\D/g, '');
  if (d.startsWith('56') && d.length > 9) return d.slice(2, 11);
  return d.slice(0, 9);
};

export const esUrlValida = (texto) =>
  /^https?:\/\/\S+\.\S+$/i.test(String(texto ?? '').trim());

// Fecha de hoy en formato ISO local "YYYY-MM-DD"
export const hoyISO = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

// Formatea entrada numérica como "dd/mm/aaaa"
export const formatearFechaInput = (texto) => {
  const digitos = soloDigitos(texto, 8);
  if (digitos.length <= 2) return digitos;
  if (digitos.length <= 4) return `${digitos.slice(0, 2)}/${digitos.slice(2)}`;
  return `${digitos.slice(0, 2)}/${digitos.slice(2, 4)}/${digitos.slice(4)}`;
};

// Convierte "dd/mm/aaaa" a "YYYY-MM-DD" validando que sea una fecha real
export const ddmmaaaaAISO = (texto) => {
  const match = String(texto ?? '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!match) return null;

  const dia = Number(match[1]);
  const mes = Number(match[2]);
  const anio = Number(match[3]);
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;

  const fecha = new Date(anio, mes - 1, dia);
  if (
    fecha.getFullYear() !== anio ||
    fecha.getMonth() !== mes - 1 ||
    fecha.getDate() !== dia
  ) {
    return null;
  }

  return `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
};
