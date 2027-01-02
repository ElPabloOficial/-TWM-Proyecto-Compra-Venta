// Panel de control estadístico (administrador). Equivale a /admin en la web.
import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import HomeHeader from '../components/HomeHeader';
import { BackLink, SectionTitle, StatCard, StateBox, adminStyles } from '../components/admin/AdminUI';
import { BarsChart, LineAreaChart } from '../components/admin/Charts';
import { useStore } from '../context/StoreContext';
import { obtenerEstadisticasAdmin } from '../services/adminService';
import { formatoCLP } from '../services/format';
import { COLORS } from '../theme/colors';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const decimal = (n) => String(n).replace('.', ',');
const porcentaje = (n) => `${n >= 0 ? '+' : ''}${decimal(n)}%`;
const millones = (n) => `$${(n / 1e6).toFixed(2).replace('.', ',')} M`;

function Bloque({ titulo, vacio, hayDatos, children }) {
  return (
    <View style={adminStyles.card}>
      <Text style={styles.cardTitle}>{titulo}</Text>
      {hayDatos ? children : <Text style={[adminStyles.muted, { marginTop: 8 }]}>{vacio}</Text>}
    </View>
  );
}

const Linea = ({ texto, valor }) => (
  <View style={styles.line}>
    <Text style={styles.lineText}>{texto}</Text>
    <Text style={styles.lineValue}>{valor}</Text>
  </View>
);

export default function AdminDashboardScreen({ onBack }) {
  const { unreadNotificationsCount } = useStore();
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError('');
    try {
      setDatos(await obtenerEstadisticasAdmin());
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const hoy = new Date();
  const ingresos = datos?.ingresosMensuales ?? [];
  const primero = ingresos[0];
  const ultimo = ingresos[ingresos.length - 1];
  const variacion = datos?.variacionIngresos;
  const c = datos?.calidad;

  return (
    <View style={adminStyles.screen}>
      <HomeHeader hideSearch searchValue="" unreadCount={unreadNotificationsCount} />
      <ScrollView
        contentContainerStyle={adminStyles.content}
        refreshControl={<RefreshControl refreshing={cargando && Boolean(datos)} onRefresh={cargar} tintColor={COLORS.primary} colors={[COLORS.primary]} />}
      >
        <BackLink onPress={onBack} />
        <Text style={adminStyles.title}>Panel de control estadístico</Text>
        <Text style={adminStyles.subtitle}>Análisis comercial, operativo y de calidad</Text>

        {error ? (
          <StateBox titulo="No pudimos cargar las estadísticas" detalle={error} onRetry={cargar} />
        ) : !datos ? (
          <StateBox cargando detalle="Cargando estadísticas..." />
        ) : (
          <>
            <View style={styles.period}>
              <Text style={styles.periodTitle}>Resumen de actividad</Text>
              <Text style={styles.periodValue}>{MESES[hoy.getMonth()]} {hoy.getFullYear()}</Text>
            </View>

            <View style={adminStyles.grid}>
              <StatCard etiqueta={variacion != null ? `${porcentaje(variacion)} este mes` : 'Este mes'} titulo="Ingresos del mes" valor={formatoCLP(datos.ingresosMes)} />
              <StatCard etiqueta="Margen 5%" titulo="Utilidad proyectada" valor={formatoCLP(datos.utilidadProyectada)} />
              <StatCard etiqueta="Operación" titulo="Ventas completadas" valor={datos.ventasCompletadas.toLocaleString('es-CL')} />
              <StatCard etiqueta="Logística" titulo="Tiempo entrega prom." valor={`${decimal(datos.tiempoEntregaDias)} días`} />
              <StatCard etiqueta="Calidad" titulo="Calificación prom." valor={`${decimal(datos.calificacionPromedio)} / 5`} />
              <StatCard etiqueta="Últimos 30 días" titulo="Nuevos clientes / día" valor={decimal(datos.promedioNuevosClientes)} />
            </View>

            <SectionTitle titulo="Rendimiento comercial" extra={ultimo ? `${MESES[ultimo.numeroMes - 1].slice(0, 3)} ${ultimo.anio}` : ''} />
            <View style={adminStyles.card}>
              <View style={styles.chartHead}>
                <Ionicons name="trending-up" size={18} color={COLORS.primary} />
                <Text style={styles.cardTitle}>Evolución de ingresos por mes</Text>
              </View>
              {ultimo ? (
                <>
                  <Text style={[adminStyles.muted, { marginTop: 4 }]}>
                    MM CLP · {MESES[primero.numeroMes - 1]}{primero.anio !== ultimo.anio ? ` ${primero.anio}` : ''} a {MESES[ultimo.numeroMes - 1].toLowerCase()} {ultimo.anio}
                  </Text>
                  <View style={styles.bigRow}>
                    <Text style={styles.big}>{millones(ultimo.monto)}</Text>
                    {/* La variación de la API compara el mes en curso: solo aplica si el gráfico termina en él */}
                    {variacion != null && ultimo.anio === hoy.getFullYear() && ultimo.numeroMes === hoy.getMonth() + 1 ? (
                      <Text style={[styles.delta, variacion < 0 && { color: COLORS.primaryDark }]}>{porcentaje(variacion)}</Text>
                    ) : null}
                  </View>
                  <LineAreaChart
                    etiquetas={ingresos.map((i) => i.mes)}
                    valores={ingresos.map((i) => i.monto)}
                    descripcion={ingresos.map((i) => `${i.mes}: ${formatoCLP(i.monto)}`).join(', ')}
                  />
                </>
              ) : (
                <Text style={[adminStyles.muted, { marginTop: 8 }]}>Aún no hay ventas registradas.</Text>
              )}
            </View>

            <SectionTitle titulo="Operación y logística" />
            <Bloque titulo="Envíos por empresa de transporte" hayDatos={datos.enviosPorEmpresa.length > 0} vacio="Aún no hay envíos registrados.">
              <BarsChart filas={datos.enviosPorEmpresa.map((e) => ({ etiqueta: e.empresa, valor: e.cantidad }))} />
            </Bloque>
            <Bloque titulo="Volumen de despachos por región" hayDatos={datos.volumenPorRegion.length > 0} vacio="Sin despachos con peso registrado por región.">
              <BarsChart filas={datos.volumenPorRegion.map((r) => ({ etiqueta: r.region, valor: r.volumen }))} />
            </Bloque>
            <Bloque titulo="Clientes activos por grupo etario" hayDatos={datos.gruposEtarios.length > 0} vacio="Aún no hay clientes con compras registradas.">
              <BarsChart filas={datos.gruposEtarios.map((g) => ({ etiqueta: g.etiqueta, valor: g.cantidad }))} />
            </Bloque>

            <SectionTitle titulo="Análisis de calidad" />
            <View style={adminStyles.card}>
              <Linea texto="Preguntas sin responder >48h" valor={c.preguntasSinResponder48h} />
              <Linea texto="Mensajes sin responder >48h" valor={c.mensajesSinResponder48h} />
              <Linea texto="Reseñas nuevas esta semana" valor={c.resenasNuevasSemana} />
              <Linea texto="Tasa de devoluciones" valor={`${decimal(c.tasaDevoluciones)}%`} />
              <Linea texto="Reintegrado devoluciones (año)" valor={formatoCLP(datos.capitalReintegradoAnio)} />
              <Linea texto="Emprendedores calif. <3" valor={c.emprendedoresBajo3} />
              <Linea texto="Vendedores servicios sin reseñas (6m)" valor={c.vendedoresServiciosSinResenas} />
            </View>

            {datos.finDeSemanaVsHabiles.length > 0 && (
              <Bloque titulo="Fines de semana vs. días hábiles" hayDatos>
                {datos.finDeSemanaVsHabiles.map((d) => (
                  <Linea key={d.tipoDia} texto={`${d.tipoDia} (${d.totalVentas})`} valor={formatoCLP(d.totalVendido)} />
                ))}
              </Bloque>
            )}
            {datos.topLtvClientes.length > 0 && (
              <Bloque titulo="Top clientes por LTV" hayDatos>
                {datos.topLtvClientes.map((t) => (
                  <Linea key={t.rut} texto={`${t.nombre} (${t.transacciones})`} valor={formatoCLP(t.ltv)} />
                ))}
              </Bloque>
            )}
            {datos.productosCompradosJuntos.length > 0 && (
              <Bloque titulo="Productos comprados juntos" hayDatos>
                {datos.productosCompradosJuntos.map((p) => (
                  <Linea key={`${p.productoA}-${p.productoB}`} texto={`${p.productoA} + ${p.productoB}`} valor={p.veces} />
                ))}
              </Bloque>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  period: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.white,
    borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, marginBottom: 12,
  },
  periodTitle: { fontSize: 12.5, fontWeight: '700', color: COLORS.textPrimary },
  periodValue: { fontSize: 12.5, fontWeight: '700', color: COLORS.primary },
  chartHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary, flexShrink: 1 },
  bigRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 8 },
  big: { fontSize: 22, fontWeight: '800', color: COLORS.textPrimary },
  delta: { fontSize: 12.5, fontWeight: '700', color: COLORS.success },
  line: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12,
    paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.border,
  },
  lineText: { flex: 1, fontSize: 12.5, color: COLORS.textSecondary },
  lineValue: { fontSize: 13.5, fontWeight: '800', color: COLORS.textPrimary },
});
