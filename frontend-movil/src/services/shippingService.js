// Empresas de despacho y sus límites volumétricos (tabla EmpresaDespacho).
// Solo el administrador puede usar estas llamadas.

import { pedir } from './apiClient';

// De la API a la pantalla
const adaptarEmpresa = (e) => ({
  id: e.id,
  nombre: e.nombre ?? '',
  alto: Number(e.alto_max_cm) || 0,
  ancho: Number(e.ancho_max_cm) || 0,
  fondo: Number(e.fondo_max_cm) || 0,
  peso: Number(e.peso_max_g) || 0, // en gramos, igual que el peso de los productos
  volumen: Number(e.volumen_max_cm3) || 0, // alto × ancho × fondo (lo calcula la API)
  despachos: Number(e.despachos) || 0,
  // Tarifa del envío (se guarda en el mismo JSON de la empresa)
  divisor: Number(e.divisor_volumetrico) || 5000, // cm³ por kg volumétrico
  tarifaKg: Number(e.tarifa_por_kg) || 0, // pesos por kg cobrado
  tarifaMinima: e.tarifa_minima != null ? Number(e.tarifa_minima) : 0, // pesos, precio mínimo de un envío
  dias: Number(e.dias_entrega) || 0, // plazo estimado en días
});

// De la pantalla a la API (el volumen no se envía: lo calcula el backend)
const armarEmpresa = (d) => ({
  nombre: String(d.nombre ?? '').trim(),
  alto_max_cm: Number(d.alto),
  ancho_max_cm: Number(d.ancho),
  fondo_max_cm: Number(d.fondo),
  peso_max_g: Number(d.peso),
  divisor_volumetrico: Number(d.divisor),
  tarifa_por_kg: Number(d.tarifaKg),
  tarifa_minima: Number(d.tarifaMinima),
  dias_entrega: Number(d.dias),
});

export async function listarEmpresas() {
  // GET /api/empresas-despacho
  const datos = await pedir('/empresas-despacho');
  return (datos ?? []).map(adaptarEmpresa);
}

export function crearEmpresa(datos) {
  // POST /api/empresas-despacho
  return pedir('/empresas-despacho', { method: 'POST', body: armarEmpresa(datos) });
}

export function actualizarEmpresa(datos) {
  // PUT /api/empresas-despacho/{id}
  return pedir(`/empresas-despacho/${encodeURIComponent(datos.id)}`, {
    method: 'PUT',
    body: armarEmpresa(datos),
  });
}

export function eliminarEmpresa(id) {
  // DELETE /api/empresas-despacho/{id} (la API la rechaza si la empresa ya tiene despachos)
  return pedir(`/empresas-despacho/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function obtenerResumenEnviosFunciones() {
  const [promedios, excedidos] = await Promise.all([
    pedir('/funciones/georreferenciacion/promedio-dias-por-empresa').catch(() => []),
    pedir('/funciones/json/productos-con-dimensiones').catch(() => []),
  ]);

  return {
    promedioDiasPorEmpresa: (promedios ?? []).map((p) => ({
      empresa: p.empresaTransporte,
      promedioDias: Number(p.promedioDias) || 0,
    })),
    productosSobreLimite: (excedidos ?? []).map((p) => ({
      id: p.id,
      nombre: p.nombre,
    })),
  };
}
