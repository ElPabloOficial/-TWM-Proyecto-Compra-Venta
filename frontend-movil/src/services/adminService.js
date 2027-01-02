import { pedir } from './apiClient';

// Normaliza los datos recibidos desde el backend.
const aUsuarioTabla = (u) => {
  const tipo = String(u.tipo ?? '').trim().toLowerCase();

  const estadoRaw = String(u.estado ?? '').trim().toLowerCase();

  return {
    id: u.rut,
    rut: u.rut,
    nombre: u.nombre ?? '',
    correo: u.correo ?? '',

    tipo: tipo === 'admin'
      ? 'administrador'
      : tipo,

    estado: estadoRaw === 'activo' ? 'Activo' : 'Inactivo',

    fecha: u.registro
      ? String(u.registro).slice(0, 10)
      : '',

    fechaNacimiento: u.fechanacimiento
      ? String(u.fechanacimiento).slice(0, 10)
      : '',

    tieneRegistros: Boolean(u.tieneRegistros),
  };
};

// LISTAR USUARIOS
export async function listarUsuarios() {
  const datos = await pedir('/admin/usuarios');
  return (datos ?? []).map(aUsuarioTabla);
}

// CREAR USUARIO
export async function crearUsuario(datos) {
  const creado = await pedir('/admin/usuarios', {
    method: 'POST',
    body: {
      rut: datos.rut,
      nombre: datos.nombre,
      correo: datos.correo,
      clave: datos.clave,
      fechanacimiento: datos.fechaNacimiento,
      tipousuario: datos.tipo,
    },
  });

  return aUsuarioTabla(creado);
}

// ACTUALIZAR USUARIO
export async function actualizarUsuario(rut, datos) {
  const actualizado = await pedir(
    `/admin/usuarios/${encodeURIComponent(rut)}`,
    {
      method: 'PUT',
      body: {
        nombre: datos.nombre,
        correo: datos.correo,
        clave: datos.clave || null,
        fechanacimiento: datos.fechaNacimiento,
        tipousuario: datos.tipo,

        ...(datos.telefonos !== undefined
          ? { telefonos: datos.telefonos }
          : {}),

        ...(datos.direccion !== undefined
          ? { direccion: datos.direccion }
          : {}),

        ...(datos.empresa !== undefined
          ? { empresa: datos.empresa }
          : {}),
      },
    }
  );

  return aUsuarioTabla(actualizado);
}

// ELIMINAR USUARIO
export async function eliminarUsuario(rut) {
  await pedir(
    `/admin/usuarios/${encodeURIComponent(rut)}`,
    { method: 'DELETE' }
  );
}

// Ventas / transacciones (AdminController: /admin/ventas)

// La BD guarda el estado como texto libre ("Completada", "Anulado", "Pendiente"...).
// Se agrupa en tres tipos para poder contar y pintar cada estado.
const tipoEstadoVenta = (estado) => {
    const e = String(estado ?? '').trim().toLowerCase();
    if (['completada', 'entregado', 'entregada'].includes(e)) return 'completada';
    if (['anulado', 'anulada', 'cancelado', 'cancelada'].includes(e)) return 'anulada';
    return 'pendiente';
};

const aTransaccion = (v) => ({
    id: v.id,
    codigo: `VEN-${String(v.id).padStart(4, '0')}`,
    fecha: v.fecha ?? null,
    estado: String(v.estado ?? '').trim(),
    tipoEstado: tipoEstadoVenta(v.estado),
    neto: Number(v.neto) || 0,
    total: Number(v.total) || 0,
    requiereDespacho: Boolean(v.requiere_despacho),
    nota: v.nota ?? '',
    cliente: v.cliente ?? '',
    rutCliente: v.rut_cliente ?? '',
    vendedor: v.vendedor ?? '',
    rutVendedor: v.rut_vendedor ?? '',
    items: (v.items ?? []).map((i) => ({
        tipo: i.tipo,
        nombre: i.nombre,
        cantidad: Number(i.cantidad) || 0,
        subtotal: Number(i.subtotal) || 0,
    })),
});

// Todas las ventas de la plataforma (solo administrador)
export async function listarVentas() {
    const datos = await pedir('/admin/ventas');
    return (datos ?? []).map(aTransaccion);
}

// Estadísticas (ReportesController: /reportes/...)

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const MESES_EN_GRAFICO = 6;

// La API devuelve solo los meses que tuvieron ventas, ordenados. Aquí se toman los últimos
// 6 meses (terminando en el último con ventas) y los meses sin ventas se rellenan con 0,
// para que el gráfico no una dos meses que no son consecutivos.
const aIngresosMensuales = (filas) => {
    if (!filas.length) return [];
    const ultimo = filas[filas.length - 1];
    const montoPorMes = new Map(filas.map((f) => [f.anio * 12 + (f.mes - 1), Number(f.total) || 0]));
    const fin = ultimo.anio * 12 + (ultimo.mes - 1);

    const meses = [];
    for (let i = MESES_EN_GRAFICO - 1; i >= 0; i--) {
        const indice = fin - i;
        meses.push({ anio: Math.floor(indice / 12), mes: (indice % 12) + 1, monto: Math.round(montoPorMes.get(indice) ?? 0) });
    }
    // Si los meses cruzan de un año a otro, se agrega el año a la etiqueta ("Dic 24")
    const variosAnios = meses[0].anio !== meses[meses.length - 1].anio;
    return meses.map((m) => ({
        anio: m.anio,
        numeroMes: m.mes,
        mes: variosAnios ? `${MESES[m.mes - 1]} ${String(m.anio).slice(2)}` : MESES[m.mes - 1],
        monto: m.monto,
    }));
};

export async function obtenerEstadisticasAdmin() {
    const [dashboard, ingresos, envios, alertas, analitica] = await Promise.all([
        pedir('/reportes/dashboard'),
        pedir('/reportes/ingresos-mensuales'),
        pedir('/reportes/envios-por-empresa'),
        pedir('/reportes/alertas'),
        pedir('/reportes/analitica').catch(() => null),
    ]);

    return {
        ingresosMes: Math.round(Number(dashboard?.ingresos_mes) || 0),
        ingresosMesAnterior: Math.round(Number(dashboard?.ingresos_mes_anterior) || 0),
        variacionIngresos: dashboard?.variacion_ingresos != null ? Number(dashboard.variacion_ingresos) : null,
        ingresosMensuales: aIngresosMensuales(ingresos ?? []),
        ventasCompletadas: Number(dashboard?.ventas_completadas) || 0,
        tiempoEntregaDias: Number(dashboard?.tiempo_entrega_promedio) || 0,
        diasPorEmpresa: (dashboard?.dias_por_empresa ?? []).map((e) => ({
            empresa: e.empresa,
            promedioDias: Number(e.promedio_dias) || 0,
        })),
        calificacionPromedio: Number(dashboard?.calificacion_promedio) || 0,
        utilidadProyectada: Math.round(Number(dashboard?.utilidad_proyectada) || 0),
        promedioNuevosClientes: Number(dashboard?.promedio_nuevos_clientes) || 0,
        capitalReintegradoAnio: Math.round(Number(dashboard?.capital_reintegrado_anio) || 0),
        enviosPorEmpresa: (envios ?? []).map((e) => ({ empresa: e.empresa, cantidad: Number(e.cantidad) || 0 })),
        calidad: {
            preguntasSinResponder48h: Number(alertas?.preguntas_sin_responder) || 0,
            mensajesSinResponder48h: Number(alertas?.mensajes_sin_responder_48h) || 0,
            resenasNuevasSemana: Number(alertas?.resenas_nuevas_semana) || 0,
            tasaDevoluciones: Number(alertas?.tasa_devoluciones) || 0,
            emprendedoresBajo3: Number(alertas?.emprendedores_baja_calificacion) || 0,
            vendedoresBajo3: alertas?.vendedores_baja_calificacion ?? [],
            vendedoresServiciosSinResenas: Number(alertas?.vendedores_servicios_sin_resenas) || 0,
        },
        finDeSemanaVsHabiles: (analitica?.fin_de_semana_vs_habiles ?? []).map((x) => ({
            tipoDia: x.tipo_dia,
            totalVentas: Number(x.total_ventas) || 0,
            totalVendido: Math.round(Number(x.total_vendido) || 0),
        })),
        volumenPorRegion: (analitica?.volumen_por_region ?? []).map((x) => ({
            region: x.region,
            volumen: Number(x.volumen) || 0,
        })),
        gruposEtarios: (analitica?.grupos_etarios ?? []).map((x) => ({
            etiqueta: `${x.grupo_etario}-${Number(x.grupo_etario) + 9}`,
            cantidad: Number(x.cantidad_clientes) || 0,
        })),
        topLtvClientes: (analitica?.top_ltv_clientes ?? []).map((x) => ({
            rut: x.rut_cliente,
            nombre: x.nombre_cliente,
            transacciones: Number(x.total_transacciones) || 0,
            ltv: Math.round(Number(x.ltv) || 0),
            ticketPromedio: Math.round(Number(x.ticket_promedio) || 0),
        })),
        productosCompradosJuntos: (analitica?.productos_comprados_juntos ?? []).map((x) => ({
            productoA: x.producto_a,
            productoB: x.producto_b,
            veces: Number(x.veces_comprados_juntos) || 0,
        })),
    };
}

//  Funciones SQL usadas en pantallas existentes del administrador 

export async function listarCategoriasVacias() {
    const datos = await pedir('/funciones/exclusion/categorias-vacias');
    return (datos ?? []).map((c) => ({ id: c.idCategoria, nombre: c.nombreCategoria }));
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
        productosSobreLimite: (excedidos ?? []).map((p) => ({ id: p.id, nombre: p.nombre })),
    };
}

export async function obtenerResumenTransacciones(anio = new Date().getFullYear()) {
    const [utilidades, reintegrado] = await Promise.all([
        pedir('/funciones/logicas/utilidad-proyectada?comision=0.05').catch(() => []),
        pedir(`/funciones/inventario/capital-reintegrado?anio=${anio}`).catch(() => 0),
    ]);
    return {
        utilidadProyectada: Math.round(Number(utilidades?.[0]?.utilidadProyectada) || 0),
        capitalReintegrado: Math.round(Number(reintegrado) || 0),
    };
}

export async function obtenerFacturaVenta(idVenta) {
    const datos = await pedir(`/funciones/logicas/factura?idVenta=${encodeURIComponent(idVenta)}`);
    return datos?.[0] ?? null;
}
