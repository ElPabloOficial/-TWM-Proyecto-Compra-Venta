// Validaciones compartidas por todos los formularios.

// Nombres de personas: solo letras (con tildes y ñ), espacios, apóstrofe y guion. Sin números.
export const soloLetras = (texto, max = 100) =>
  String(texto ?? '')
    .replace(/[^\p{L}\s'-]/gu, '')
    .replace(/^\s+/, '')
    .replace(/\s{2,}/g, ' ')
    .slice(0, max);

// Solo dígitos (teléfono, precios, stock, cantidades...). "max" limita la cantidad de dígitos.
export const soloDigitos = (texto, max) =>
  String(texto ?? '')
    .replace(/\D/g, '')
    .slice(0, max);

// Formatea un número o texto numérico con puntos de miles para mostrarlo en inputs (ej: 100000 -> "100.000").
export const formatoMiles = (valor) => {
  const digitos = soloDigitos(valor);
  return digitos === '' ? '' : Number(digitos).toLocaleString('es-CL');
};

// Porcentaje entero entre 0 y 100 (ofertas). Vacío si no hay nada escrito.
export const soloPorcentaje = (texto) => {
  const digitos = soloDigitos(texto, 3);
  return digitos === '' ? '' : String(Math.min(100, Number(digitos)));
};

// Códigos (SKU, número de seguimiento): letras sin tildes, números, guion y guion bajo, en mayúsculas.
export const soloCodigo = (texto, max = 30) =>
  String(texto ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, max);

// Texto corto con letras, números, espacios y guion (por ejemplo "1-2 días").
export const soloAlfanumerico = (texto, max = 30) =>
  String(texto ?? '')
    .replace(/[^\p{L}\d\s-]/gu, '')
    .replace(/^\s+/, '')
    .replace(/\s{2,}/g, ' ')
    .slice(0, max);

// Validadores

// Nombre completo: empieza con una letra, solo letras/espacios/apóstrofe/guion y al menos 3 caracteres.
export const esNombreValido = (texto) => {
  const t = String(texto ?? '').trim();
  return t.length >= 3 && /^[\p{L}][\p{L}\s'-]*$/u.test(t);
};

// Correo: elimina espacios y caracteres inválidos (como / # $ % ! ? * =); deja solo [A-Za-z0-9._+-] y un @.
export const soloCorreo = (texto, max = 100) => {
  const limpio = String(texto ?? '')
    .replace(/[^A-Za-z0-9._+\-@]/g, '')
    .replace(/\.{2,}/g, '.');
  const arroba = limpio.indexOf('@');
  if (arroba === -1) return limpio.slice(0, max);
  const local = limpio.slice(0, arroba);
  const dominio = limpio.slice(arroba + 1).replace(/@/g, '');
  return `${local}@${dominio}`.slice(0, max);
};

export const esCorreoValido = (texto) => {
  const t = String(texto ?? '');
  if (!t || t.length > 100 || /\s/.test(t)) return false;
  const partes = t.split('@');
  if (partes.length !== 2) return false;
  const [local, dominio] = partes;
  if (!local || local.length > 64 || local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
    return false;
  }
  if (!/^[A-Za-z0-9._+-]+$/.test(local)) return false;
  if (!dominio || dominio.length > 253 || dominio.includes('..')) return false;
  const etiquetas = dominio.split('.');
  if (etiquetas.length < 2) return false;
  const tld = etiquetas[etiquetas.length - 1];
  if (!/^[A-Za-z]{2,24}$/.test(tld)) return false;
  return etiquetas.every((e) => e.length >= 1 && e.length <= 63 && /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(e));
};

// Teléfono chileno: 9 dígitos sin empezar en 0 (ej. 912345678 celular o 212345678 fijo).
// Coincide con CHECK (Numero >= 99999999) de la BD, que guarda el número sin el +56.
export const esTelefonoValido = (texto) => /^[1-9]\d{8}$/.test(String(texto ?? ''));

// Página web: debe empezar con http:// o https:// y tener un dominio válido sin espacios.
export const esUrlValida = (texto) => {
  const t = String(texto ?? '');
  if (!t || t.length > 100 || /\s/.test(t)) return false;
  return /^https?:\/\/(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,24}(?::\d{1,5})?(?:[/?#][^\s]*)?$/i.test(t);
};

// Un teléfono guardado como "+56 9 8765 4321" se lleva a sus 9 dígitos: "987654321".
export const telefonoADigitos = (texto) => {
  const d = String(texto ?? '').replace(/\D/g, '');
  if (d.startsWith('56') && d.length > 9) return d.slice(2, 11);
  return d.slice(0, 9);
};