import { pedir } from './apiClient';

// BACKEND: GET /api/productos/{id} (público)
export async function obtenerProductoPorId(id) {
  return pedir(`/productos/${id}`);
}

// BACKEND: GET /api/servicios/{id} (público)
export async function obtenerServicioPorId(id) {
  return pedir(`/servicios/${id}`);
}

// BACKEND: GET /api/productos (público, usado para relacionados)
export async function obtenerProductos() {
  return (await pedir('/productos')) ?? [];
}

// BACKEND: GET /api/servicios (público, usado para relacionados)
export async function obtenerServicios() {
  return (await pedir('/servicios')) ?? [];
}

// BACKEND: GET /api/resenias/producto/{id}
export async function obtenerReseniasProducto(idProducto) {
  return (await pedir(`/resenias/producto/${idProducto}`)) ?? [];
}

// BACKEND: GET /api/resenias/servicio/{id}
export async function obtenerReseniasServicio(idServicio) {
  return (await pedir(`/resenias/servicio/${idServicio}`)) ?? [];
}

// BACKEND: GET /api/preguntas/producto/{id}
export async function obtenerPreguntasProducto(idProducto) {
  return (await pedir(`/preguntas/producto/${idProducto}`)) ?? [];
}

// BACKEND: GET /api/preguntas/servicio/{id}
export async function obtenerPreguntasServicio(idServicio) {
  return (await pedir(`/preguntas/servicio/${idServicio}`)) ?? [];
}

// BACKEND: POST /api/preguntas (requiere JWT)
export async function crearPregunta(tipo, idItem, pregunta) {
  return pedir('/preguntas', {
    method: 'POST',
    body: {
      tipo,
      id_item: idItem,
      pregunta,
    },
  });
}

// Utilidades de características portadas desde frontend/src/components/organisms/ProductDescription/ProductDescription.jsx
const CLAVES_OCULTAS = ['descripcion', 'precio', 'visibilidad', 'stock'];

const ORDEN = [
  'color', 'material', 'talla', 'peso', 'alto', 'ancho', 'fondo',
  'ram', 'almacenamiento', 'garantia', 'modalidad', 'requisitos', 'sku',
];

const NOMBRES = {
  color: 'Color',
  material: 'Material',
  talla: 'Talla',
  peso: 'Peso',
  peso_max: 'Peso máximo',
  alto: 'Alto',
  alto_max: 'Alto máximo',
  ancho: 'Ancho',
  ancho_max: 'Ancho máximo',
  fondo: 'Fondo',
  fondo_max: 'Fondo máximo',
  ram: 'Memoria RAM',
  almacenamiento: 'Almacenamiento',
  garantia: 'Garantía',
  modalidad: 'Modalidad',
  requisitos: 'Requisitos',
  sku: 'SKU',
};

const UNIDADES = { cm: 'cm', kg: 'kg', g: 'g', gb: 'GB', mb: 'MB' };

const humanizar = (texto) => {
  const limpio = texto.replace(/_/g, ' ').trim();
  return limpio.charAt(0).toUpperCase() + limpio.slice(1);
};

const separarUnidad = (clave) => {
  const coincidencia = clave.match(/^(.*)_(cm|kg|g|gb|mb)$/i);
  return coincidencia
    ? { base: coincidencia[1], unidad: UNIDADES[coincidencia[2].toLowerCase()] }
    : { base: clave, unidad: '' };
};

const formatoNumero = (n, decimales = 2) => {
  const fijo = Number(n).toFixed(decimales).replace(/\.?0+$/, '');
  const [ent, dec] = fijo.split('.');
  const entPuntos = ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return dec ? `${entPuntos},${dec}` : entPuntos;
};

const formatoPeso = (gramos) =>
  gramos >= 1000
    ? `${formatoNumero(gramos / 1000, 3)} kg`
    : `${formatoNumero(gramos)} g`;

const formatoValor = (base, unidad, valor) => {
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No';
  if (Array.isArray(valor)) return valor.join(', ');
  if (valor !== null && typeof valor === 'object') {
    return Object.entries(valor)
      .map(([k, v]) => `${humanizar(k)}: ${v}`)
      .join(', ');
  }

  const numero = typeof valor === 'number' ? valor : Number(valor);
  const esNumero = valor !== '' && Number.isFinite(numero);

  if (esNumero && base.startsWith('peso')) {
    if (unidad === 'kg') return `${formatoNumero(numero, 3)} kg`;
    return formatoPeso(numero);
  }
  if (esNumero) {
    return unidad ? `${formatoNumero(numero)} ${unidad}` : formatoNumero(numero);
  }
  return unidad ? `${valor} ${unidad}` : String(valor);
};

export const filasDeCaracteristicas = (caracteristicas) =>
  Object.entries(caracteristicas ?? {})
    .filter(([clave, valor]) => {
      if (CLAVES_OCULTAS.includes(clave)) return false;
      if (valor === null || valor === undefined || valor === '') return false;
      return !(Array.isArray(valor) && valor.length === 0);
    })
    .map(([clave, valor], indice) => {
      const { base, unidad } = separarUnidad(clave);
      const posicion = ORDEN.indexOf(base);
      return {
        clave,
        indice,
        posicion: posicion === -1 ? ORDEN.length : posicion,
        etiqueta: NOMBRES[base] ?? humanizar(base),
        valor: formatoValor(base, unidad, valor),
      };
    })
    .sort((a, b) => a.posicion - b.posicion || a.indice - b.indice);
