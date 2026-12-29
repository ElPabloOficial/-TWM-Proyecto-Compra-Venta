// BACKEND: conecta la gestión de servicios del vendedor con la API real.
// Endpoints: /api/servicios/mis-servicios, /api/servicios, /api/servicios/imagen,
// /api/categorias y /api/ofertas.

import { pedir, resolverRutaImagen, urlImagen } from './apiClient';
import { calcularEstadoOferta } from './inventoryService';
import { hoyISO } from './validaciones';

export { calcularEstadoOferta };

export const MODALIDADES_SERVICIO = ['Presencial', 'Online', 'A domicilio'];
export const MAX_MINUTOS = 23 * 60 + 59; // máx. 23:59 (tipo TIME en PostgreSQL)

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

const quitarTildes = (t) =>
  String(t ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const dos = (n) => String(n).padStart(2, '0');
const minutosAHora = (minutos) =>
  `${dos(Math.floor(minutos / 60))}:${dos(minutos % 60)}:00`;

const horaAMinutos = (hora) => {
  const [h = 0, m = 0] = String(hora ?? '').split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
};

const adaptarServicio = (s) => {
  const c = leerJson(s.caracteristicas);
  const hayOferta =
    s.id_oferta != null && s.ofertaactiva === true && s.preciooferta != null;

  const base = {
    id: s.id,
    codigo: c.codigo ?? '',
    nombre: s.nombre ?? '',
    descripcion: c.descripcion ?? '',
    categoriaId: s.categorias?.[0] ?? '',
    modalidad: c.modalidad ?? '',
    duracion: horaAMinutos(s.duracion),
    precio: Number(s.precio ?? 0),
    imagen: urlImagen(s.imagen),
    _imagenRuta: s.imagen ?? null,
    restriccionEdad: Boolean(s.restriccionedad),
    oferta: hayOferta ? Math.round(Number(s.preciooferta) * 100) : 0,
    ofertaInicio: hayOferta ? s.fechainicio ?? '' : '',
    ofertaFin: hayOferta ? s.fechafin ?? '' : '',
    idOferta: hayOferta ? s.id_oferta : null,
    _caracteristicas: c,
  };

  return {
    ...base,
    estadoOferta: calcularEstadoOferta(base),
  };
};

// BACKEND: GET /api/servicios/mis-servicios (solo servicios del vendedor autenticado)
export async function listarMisServicios() {
  const datos = await pedir('/servicios/mis-servicios');
  return (datos ?? []).map(adaptarServicio);
}

// BACKEND: GET /api/categorias (filtra descendientes bajo la raíz "Servicios")
export async function listarCategoriasServicio() {
  const lista = await pedir('/categorias');
  const todas = (lista ?? []).map((c) => ({
    id: c.id,
    nombre: c.nombre ?? '',
    padreId: c.id_categoria_padre ?? null,
  }));

  const porId = new Map(todas.map((c) => [c.id, c]));
  const raizServicios = todas.find(
    (c) =>
      c.padreId == null &&
      quitarTildes(c.nombre).toLowerCase().trim() === 'servicios'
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

  if (raizServicios) {
    visitar(raizServicios.id, '');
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
    porId: Object.fromEntries(
      Array.from(porId.entries()).map(([id, c]) => [id, c.nombre])
    ),
  };
}

const armarServicio = (datos, rutaImagen) => ({
  nombre: datos.nombre,
  restriccionedad: Boolean(datos.restriccionEdad),
  duracion: minutosAHora(datos.duracion),
  caracteristicas: {
    ...(datos._caracteristicas ?? {}),
    codigo: datos.codigo,
    descripcion: datos.descripcion,
    modalidad: datos.modalidad,
  },
  id_categoria: Number(datos.categoriaId),
  precio: Math.round(Number(datos.precio)),
  imagen: rutaImagen ?? null,
});

function validarServicio(datos) {
  if (
    !Number.isInteger(datos.duracion) ||
    datos.duracion <= 0 ||
    datos.duracion > MAX_MINUTOS
  ) {
    throw new Error(
      `La duración debe ser un número entero de minutos entre 1 y ${MAX_MINUTOS}.`
    );
  }
  if (!(datos.oferta > 0)) return;
  if (datos.oferta >= 100) {
    throw new Error('La oferta debe ser menor a 100 %.');
  }
  if (!datos.ofertaInicio || !datos.ofertaFin) {
    throw new Error(
      'Indica la fecha de inicio y de término de la oferta (dd/mm/aaaa).'
    );
  }
  if (datos.ofertaInicio > hoyISO()) {
    throw new Error(
      'Por ahora la oferta no puede empezar en una fecha futura: usa hoy o una fecha anterior.'
    );
  }
  if (datos.ofertaFin <= datos.ofertaInicio) {
    throw new Error('La fecha de término debe ser posterior a la de inicio.');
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
        id_servicio: datos.id,
        fechainicio: datos.ofertaInicio,
        fechafin: datos.ofertaFin,
      },
    });
  }
}

// BACKEND: sube imagen (si hay nueva) -> POST /api/servicios + oferta opcional en /api/ofertas
export async function crearServicio(datos) {
  validarServicio(datos);
  const rutaImagen = await resolverRutaImagen(
    '/servicios/imagen',
    datos.imagen,
    datos._imagenRuta ?? null
  );
  const creado = await pedir('/servicios', {
    method: 'POST',
    body: armarServicio(datos, rutaImagen),
  });

  try {
    await sincronizarOferta({ ...datos, id: creado.id }, null);
  } catch (e) {
    throw new Error(
      `El servicio se creó, pero no se pudo guardar la oferta: ${e.message}`
    );
  }
  return creado.id;
}

// BACKEND: PUT /api/servicios/{id} + sincronización de oferta en /api/ofertas
export async function actualizarServicio(datos, original) {
  validarServicio(datos);
  const rutaImagen = await resolverRutaImagen(
    '/servicios/imagen',
    datos.imagen,
    original?._imagenRuta ?? datos._imagenRuta ?? null
  );
  await pedir(`/servicios/${datos.id}`, {
    method: 'PUT',
    body: armarServicio(datos, rutaImagen),
  });
  await sincronizarOferta(datos, original);
}

// BACKEND: DELETE /api/servicios/{id}
export async function eliminarServicio(id) {
  await pedir(`/servicios/${id}`, { method: 'DELETE' });
}
