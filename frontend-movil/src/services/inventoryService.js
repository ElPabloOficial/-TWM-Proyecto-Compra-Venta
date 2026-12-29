// BACKEND: conecta la gestión de inventario del vendedor con la API real.
// Endpoints: /api/productos/mis-productos, /api/productos, /api/productos/imagen,
// /api/categorias, /api/inventarios, /api/inventarios/almacenar y /api/ofertas.

import { pedir, resolverRutaImagen, urlImagen } from './apiClient';
import { hoyISO } from './validaciones';

const leerJson = (valor) => {
  if (!valor) return {};
  if (typeof valor === 'object') return valor;
  try {
    const parsed = JSON.parse(valor);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

export const soloCodigo = (texto, max = 30) =>
  String(texto ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, max);

export const soloPorcentaje = (texto) => {
  const digitos = String(texto ?? '').replace(/\D/g, '').slice(0, 3);
  return digitos === '' ? '' : String(Math.min(100, Number(digitos)));
};

export const formatoMiles = (valor) => {
  const digitos = String(valor ?? '').replace(/\D/g, '');
  if (digitos === '') return '';
  return Number(digitos).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

export const isoADDMMAAAA = (iso) => {
  const match = String(iso ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return '';
  return `${match[3]}/${match[2]}/${match[1]}`;
};

// --- Manejo de características dinámicas (igual que CaracteristicasEditor.jsx en web) ---
const CLAVES_OCULTAS = ['visibilidad', 'descripcion', 'precio', 'stock', 'tipo'];
const CLAVES_ENVIO = ['peso', 'alto_cm', 'ancho_cm'];

const NOMBRES_CARAC = {
  color: 'Color',
  material: 'Material',
  marca: 'Marca',
  modelo: 'Modelo',
  garantia: 'Garantía',
  talla: 'Talla',
  capacidad: 'Capacidad',
  potencia: 'Potencia',
  voltaje: 'Voltaje',
  ram: 'Memoria RAM',
  almacenamiento: 'Almacenamiento',
  procesador: 'Procesador',
  pantalla: 'Pantalla',
  bateria: 'Batería',
  origen: 'Origen',
  dimensiones: 'Dimensiones',
};

const quitarTildes = (t) =>
  String(t ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const aClave = (texto) =>
  quitarTildes(texto)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

const CLAVE_POR_ETIQUETA = Object.fromEntries(
  Object.entries(NOMBRES_CARAC).map(([clave, etiqueta]) => [aClave(etiqueta), clave])
);

const claveBase = (etiqueta) => {
  const slug = aClave(etiqueta);
  return CLAVE_POR_ETIQUETA[slug] ?? slug;
};

const humanizar = (clave) =>
  String(clave ?? '')
    .replace(/_/g, ' ')
    .replace(/^./, (l) => l.toUpperCase());

const UNIDADES_SUFIJO = [
  ['_cm', 'cm'],
  ['_mm', 'mm'],
  ['_kg', 'kg'],
  ['_g', 'g'],
  ['_ml', 'ml'],
  ['_l', 'L'],
  ['_w', 'W'],
  ['_v', 'V'],
  ['_gb', 'GB'],
  ['_mb', 'MB'],
  ['_hz', 'Hz'],
  ['_meses', 'meses'],
];

const separarUnidad = (clave) => {
  const c = String(clave ?? '').toLowerCase();
  for (const [sufijo, unidad] of UNIDADES_SUFIJO) {
    if (c.endsWith(sufijo)) {
      return { base: clave.slice(0, -sufijo.length), unidad };
    }
  }
  return { base: clave, unidad: '' };
};

let contadorCarac = 0;
export const nuevoIdCaracteristica = () => `c${++contadorCarac}`;

export const caracteristicasAFilas = (json = {}) =>
  Object.entries(json ?? {})
    .filter(
      ([clave, v]) =>
        !CLAVES_OCULTAS.includes(clave) &&
        !CLAVES_ENVIO.includes(clave) &&
        clave !== 'sku' &&
        v !== null &&
        typeof v !== 'object'
    )
    .map(([clave, v]) => {
      const { base, unidad } = separarUnidad(clave);
      const etiqueta = NOMBRES_CARAC[base] ?? humanizar(base);
      const valor = unidad ? `${v} ${unidad}` : String(v);
      return {
        id: nuevoIdCaracteristica(),
        etiqueta,
        valor,
        original: { clave, valor: v, etiqueta, texto: valor },
      };
    });

export const filasACaracteristicas = (filas = [], original = {}) => {
  const resultado = {};
  Object.entries(original ?? {}).forEach(([clave, v]) => {
    if (
      CLAVES_OCULTAS.includes(clave) ||
      clave === 'sku' ||
      (v !== null && typeof v === 'object')
    ) {
      resultado[clave] = v;
    }
  });
  filas.forEach(({ etiqueta, valor, original: o }) => {
    const texto = String(valor ?? '').trim();
    if (!texto) return;
    if (o && o.etiqueta === etiqueta && o.texto === valor) {
      resultado[o.clave] = o.valor;
      return;
    }
    const clave = claveBase(etiqueta);
    if (!clave || CLAVES_ENVIO.includes(clave) || ['alto', 'ancho'].includes(clave)) {
      return;
    }
    resultado[clave] = /^\d+([.,]\d+)?$/.test(texto)
      ? Number(texto.replace(',', '.'))
      : texto;
  });
  return resultado;
};

export const calcularEstadoOferta = (p) => {
  if (!(p.oferta > 0) || !p.ofertaInicio || !p.ofertaFin) return '';
  const hoy = hoyISO();
  if (hoy < p.ofertaInicio) return 'programada';
  if (hoy > p.ofertaFin) return 'vencida';
  return 'vigente';
};

const adaptarProducto = (p) => {
  const c = leerJson(p.caracteristicas);
  const hayOferta =
    p.id_oferta != null && p.ofertaactiva === true && p.preciooferta != null;

  const base = {
    id: p.id,
    nombre: p.nombre ?? '',
    sku: c.sku ?? '',
    descripcion: c.descripcion ?? '',
    categoriaId: p.categorias?.[0] ?? '',
    precio: Number(c.precio ?? 0),
    stock: Number(p.stockactual ?? 0),
    imagen: urlImagen(p.imagen),
    _imagenRuta: p.imagen ?? null,
    restriccionEdad: Boolean(p.restriccionedad),
    visible: c.visibilidad !== 'Oculto',
    oferta: hayOferta ? Math.round(Number(p.preciooferta) * 100) : 0,
    ofertaInicio: hayOferta ? p.fechainicio ?? '' : '',
    ofertaFin: hayOferta ? p.fechafin ?? '' : '',
    idOferta: hayOferta ? p.id_oferta : null,
    _caracteristicas: c,
  };

  return {
    ...base,
    estadoOferta: calcularEstadoOferta(base),
  };
};

// BACKEND: GET /api/productos/mis-productos (solo productos del vendedor autenticado)
export async function listarMisProductos() {
  const datos = await pedir('/productos/mis-productos');
  return (datos ?? []).map(adaptarProducto);
}

// BACKEND: GET /api/categorias (filtra descendientes bajo la raíz "Productos")
export async function listarCategoriasProducto() {
  const lista = await pedir('/categorias');
  const todas = (lista ?? []).map((c) => ({
    id: c.id,
    nombre: c.nombre ?? '',
    padreId: c.id_categoria_padre ?? null,
  }));

  const porId = new Map(todas.map((c) => [c.id, c]));
  const raizProductos = todas.find(
    (c) => c.padreId == null && quitarTildes(c.nombre).toLowerCase().trim() === 'productos'
  );

  const opciones = [];
  const visitar = (padreId, prefijo) => {
    const hijas = todas
      .filter((c) => c.padreId === padreId)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

    hijas.forEach((h) => {
      const ruta = prefijo ? `${prefijo} › ${h.nombre}` : h.nombre;
      opciones.push({
        id: h.id,
        nombre: ruta,
        nombreCorto: h.nombre,
        padreId: h.padreId,
      });
      visitar(h.id, ruta);
    });
  };

  if (raizProductos) {
    visitar(raizProductos.id, '');
  } else {
    todas.forEach((c) => {
      opciones.push({
        id: c.id,
        nombre: c.nombre,
        nombreCorto: c.nombre,
        padreId: c.padreId,
      });
    });
  }

  return {
    opciones,
    porId: Object.fromEntries(Array.from(porId.entries()).map(([id, c]) => [id, c.nombre])),
  };
}

const armarCaracteristicas = (datos) => {
  const { descripcion: _anterior, ...resto } = datos._caracteristicas ?? {};
  const descripcion = (datos.descripcion ?? '').trim();
  const visible = datos.visible !== false && Number(datos.stock) > 0;
  return {
    ...resto,
    visibilidad: visible ? 'Activo' : 'Oculto',
    sku: datos.sku,
    ...(descripcion ? { descripcion } : {}),
    precio: Number(datos.precio),
  };
};

const armarProducto = (datos, rutaImagen) => ({
  nombre: datos.nombre,
  restriccionedad: Boolean(datos.restriccionEdad),
  caracteristicas: armarCaracteristicas(datos),
  id_categoria: Number(datos.categoriaId),
  imagen: rutaImagen ?? null,
});

// BACKEND: GET /api/inventarios (si el vendedor no tiene uno, crea uno con stockminimo 10)
async function obtenerInventarioId() {
  const inventarios = await pedir('/inventarios');
  if (Array.isArray(inventarios) && inventarios.length > 0) {
    return inventarios[0].id;
  }
  const nuevo = await pedir('/inventarios', {
    method: 'POST',
    body: { stockminimo: 10, stockmaximo: 10000 },
  });
  return nuevo.id;
}

// BACKEND: POST /api/inventarios/almacenar
async function guardarStock(idProducto, stock) {
  const idInventario = await obtenerInventarioId();
  await pedir('/inventarios/almacenar', {
    method: 'POST',
    body: {
      id_inventario: idInventario,
      id_producto: idProducto,
      stockactual: Number(stock),
    },
  });
}

function validarOferta(datos) {
  if (!(datos.oferta > 0)) return;
  if (datos.oferta >= 100) {
    throw new Error('La oferta debe ser menor a 100 %.');
  }
  if (!datos.ofertaInicio || !datos.ofertaFin) {
    throw new Error('Indica la fecha de inicio y de término de la oferta (dd/mm/aaaa).');
  }
  if (datos.ofertaInicio > hoyISO()) {
    throw new Error(
      'Por ahora la oferta no puede empezar en una fecha futura: usa hoy o una fecha anterior.'
    );
  }
  if (datos.ofertaFin < datos.ofertaInicio) {
    throw new Error('La fecha de término no puede ser anterior a la de inicio.');
  }
}

// BACKEND: DELETE /api/ofertas/{id} + POST /api/ofertas solo si cambió la oferta
async function sincronizarOferta(datos, original) {
  const cambio =
    !original ||
    original.oferta !== datos.oferta ||
    original.ofertaInicio !== datos.ofertaInicio ||
    original.ofertaFin !== datos.ofertaFin;
  if (!cambio) return;

  if (original?.idOferta) {
    await pedir(`/ofertas/${original.idOferta}`, { method: 'DELETE' });
  }
  if (datos.oferta > 0) {
    await pedir('/ofertas', {
      method: 'POST',
      body: {
        preciooferta: Math.round(datos.oferta) / 100,
        estado: true,
        id_producto: datos.id,
        fechainicio: datos.ofertaInicio,
        fechafin: datos.ofertaFin,
      },
    });
  }
}

// BACKEND: sube imagen (si hay nueva) -> POST /api/productos + POST /api/inventarios/almacenar
export async function crearProducto(datos) {
  const rutaImagen = await resolverRutaImagen(
    '/productos/imagen',
    datos.imagen,
    datos._imagenRuta ?? null
  );
  const creado = await pedir('/productos', {
    method: 'POST',
    body: armarProducto(datos, rutaImagen),
  });

  try {
    await guardarStock(creado.id, datos.stock);
  } catch (e) {
    throw new Error(`El producto se creó, pero no se pudo guardar el stock: ${e.message}`);
  }
  return creado.id;
}

// BACKEND: primero stock (trigger de visibilidad), luego PUT /api/productos/{id} y oferta
export async function actualizarProducto(datos, original) {
  validarOferta(datos);
  const rutaImagen = await resolverRutaImagen(
    '/productos/imagen',
    datos.imagen,
    original?._imagenRuta ?? datos._imagenRuta ?? null
  );
  await guardarStock(datos.id, datos.stock);
  await pedir(`/productos/${datos.id}`, {
    method: 'PUT',
    body: armarProducto(datos, rutaImagen),
  });
  await sincronizarOferta(datos, original);
}

// BACKEND: DELETE /api/productos/{id}
export async function eliminarProducto(id) {
  await pedir(`/productos/${id}`, { method: 'DELETE' });
}
