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
