export const formatoCLP = (valor) => {
  if (valor === null || valor === undefined || Number.isNaN(Number(valor))) {
    return 'Consultar precio';
  }
  const redondeado = Math.round(Number(valor));
  const conPuntos = redondeado
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `$${conPuntos}`;
};

export const limpiarRut = (rut) =>
  String(rut ?? '').replace(/[.\s]/g, '').toUpperCase();

export const formatearRut = (valor) => {
  let out = String(valor ?? '')
    .replace(/[^0-9kK]/g, '')
    .replace(/[kK](?=.)/g, '')
    .slice(0, 9);
  if (/^[kK]$/.test(out)) out = '';

  if (out.length > 1) {
    const cuerpo = out.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const dv = out.slice(-1);
    out = `${cuerpo}-${dv}`;
  }
  return out.toUpperCase();
};

export const isValidRut = (rut) => {
  const normalizedRut = String(rut ?? '').trim().toUpperCase();
  const match = normalizedRut.match(/^([1-9]\d{0,2}(?:\.\d{3}){0,2})-([\dK])$/);

  if (!match) return false;

  const [, formattedBody, verifierDigit] = match;
  const body = formattedBody.replace(/\./g, '');
  if (body.length > 8) return false;

  let sum = 0;
  let multiplier = 2;

  for (let index = body.length - 1; index >= 0; index -= 1) {
    sum += Number(body[index]) * multiplier;
    multiplier = multiplier === 7 ? 2 : multiplier + 1;
  }

  const remainder = 11 - (sum % 11);
  const expectedDigit =
    remainder === 11 ? '0' : remainder === 10 ? 'K' : String(remainder);

  return verifierDigit === expectedDigit;
};
