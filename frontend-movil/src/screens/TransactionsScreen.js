// Transacciones del administrador: todas las ventas de la plataforma. Equivale a /transacciones en la web.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal, RefreshControl, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import HomeHeader from '../components/HomeHeader';
import SelectPicker from '../components/SelectPicker';
import { BackLink, SectionTitle, StatCard, StateBox, adminStyles } from '../components/admin/AdminUI';
import { useStore } from '../context/StoreContext';
import { listarVentas, obtenerFacturaVenta, obtenerResumenTransacciones } from '../services/adminService';
import { formatoCLP } from '../services/format';
import { COLORS } from '../theme/colors';

const POR_PAGINA = 8;
const ESTADOS = {
  completada: { color: '#278252', backgroundColor: '#E0F2E8' },
  anulada: { color: COLORS.primaryDark, backgroundColor: COLORS.accentSoft },
  pendiente: { color: '#9A6700', backgroundColor: '#FDF0DC' },
};
const marca = (f) => (f ? new Date(f).getTime() : 0);
const fechaCorta = (f) => {
  if (!f) return '—';
  const [a, m, d] = String(f).slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
};
const normalizar = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const ORDENES = [
  { id: 'fecha-desc', nombre: 'Fecha: más reciente', fn: (a, b) => marca(b.fecha) - marca(a.fecha) || b.id - a.id },
  { id: 'fecha-asc', nombre: 'Fecha: menos reciente', fn: (a, b) => marca(a.fecha) - marca(b.fecha) || a.id - b.id },
  { id: 'monto-desc', nombre: 'Monto: mayor a menor', fn: (a, b) => b.total - a.total },
  { id: 'monto-asc', nombre: 'Monto: menor a mayor', fn: (a, b) => a.total - b.total },
  { id: 'codigo-asc', nombre: 'Venta: menor a mayor', fn: (a, b) => a.id - b.id },
  { id: 'codigo-desc', nombre: 'Venta: mayor a menor', fn: (a, b) => b.id - a.id },
];

const Fila = ({ etiqueta, valor, fuerte }) => (
  <View style={styles.detailRow}>
    <Text style={[styles.detailLabel, fuerte && styles.strong]}>{etiqueta}</Text>
    <Text style={[styles.detailValue, fuerte && styles.strong]}>{valor}</Text>
  </View>
);

function DetalleVenta({ venta, onClose }) {
  const [factura, setFactura] = useState(null);

  useEffect(() => {
    let activo = true;
    obtenerFacturaVenta(venta.id)
      .then((f) => activo && setFactura(f))
      .catch(() => {});
    return () => { activo = false; };
  }, [venta.id]);

  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>Transacción {venta.codigo}</Text>
            <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Cerrar">
              <Ionicons name="close" size={22} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>
          <ScrollView>
            <Fila etiqueta="Fecha" valor={fechaCorta(venta.fecha)} />
            <Fila etiqueta="Estado" valor={venta.estado} />
            <Fila etiqueta="Cliente" valor={`${venta.cliente} (${venta.rutCliente})`} />
            <Fila etiqueta="Vendedor" valor={`${venta.vendedor} (${venta.rutVendedor})`} />
            <Fila etiqueta="Despacho" valor={venta.requiereDespacho ? 'Con despacho' : 'Sin despacho'} />
            {venta.nota ? <Fila etiqueta="Nota" valor={venta.nota} /> : null}

            <Text style={styles.itemsTitle}>Detalle</Text>
            {venta.items.length === 0 ? (
              <Text style={adminStyles.muted}>Esta venta no tiene artículos asociados.</Text>
            ) : venta.items.map((i, n) => (
              <Fila key={`${i.tipo}-${n}`} etiqueta={`${i.cantidad} × ${i.nombre} (${i.tipo})`} valor={formatoCLP(i.subtotal)} />
            ))}

            <View style={styles.totals}>
              <Fila etiqueta="Neto" valor={formatoCLP(factura?.valorNeto ?? venta.neto)} />
              <Fila etiqueta="IVA" valor={formatoCLP(factura?.montoIva ?? venta.total - venta.neto)} />
              {Number(factura?.montoDescuento) > 0 && <Fila etiqueta="Descuento aplicado" valor={`-${formatoCLP(factura.montoDescuento)}`} />}
              {Number(factura?.recargoEnvio) > 0 && <Fila etiqueta="Recargo envío" valor={formatoCLP(factura.recargoEnvio)} />}
              <Fila etiqueta="Total" valor={formatoCLP(venta.total)} fuerte />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export default function TransactionsScreen({ onBack }) {
  const { unreadNotificationsCount } = useStore();
  const [ventas, setVentas] = useState([]);
  const [resumen, setResumen] = useState({ utilidadProyectada: 0, capitalReintegrado: 0 });
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [orden, setOrden] = useState('fecha-desc');
  const [pagina, setPagina] = useState(1);
  const [seleccionada, setSeleccionada] = useState(null);

  const cargar = useCallback(async (refresh = false) => {
    if (refresh) setRefrescando(true);
    else setCargando(true);
    setError('');
    try {
      const [lista, extra] = await Promise.all([listarVentas(), obtenerResumenTransacciones()]);
      setVentas(lista);
      setResumen(extra);
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  // Las ventas anuladas no suman al monto vendido
  const montoVendido = ventas.filter((v) => v.tipoEstado !== 'anulada').reduce((s, v) => s + v.total, 0);
  const completadas = ventas.filter((v) => v.tipoEstado === 'completada').length;
  const anuladas = ventas.filter((v) => v.tipoEstado === 'anulada').length;

  const ordenadas = useMemo(() => {
    const termino = normalizar(busqueda.trim());
    return ventas
      .filter((v) => !termino || [v.codigo, v.id, v.cliente, v.rutCliente, v.vendedor, v.rutVendedor, v.estado]
        .some((campo) => normalizar(campo).includes(termino)))
      .sort(ORDENES.find((o) => o.id === orden).fn);
  }, [ventas, busqueda, orden]);

  const totalPaginas = Math.max(1, Math.ceil(ordenadas.length / POR_PAGINA));
  const actual = Math.min(pagina, totalPaginas);
  const visibles = ordenadas.slice((actual - 1) * POR_PAGINA, actual * POR_PAGINA);

  return (
    <View style={adminStyles.screen}>
      <HomeHeader hideSearch searchValue="" unreadCount={unreadNotificationsCount} />
      <ScrollView
        contentContainerStyle={adminStyles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refrescando} onRefresh={() => cargar(true)} tintColor={COLORS.primary} colors={[COLORS.primary]} />}
      >
        <BackLink onPress={onBack} />
        <Text style={adminStyles.title}>Transacciones</Text>
        <Text style={adminStyles.subtitle}>Todas las ventas registradas en la plataforma</Text>

        {cargando ? (
          <StateBox cargando detalle="Cargando transacciones..." />
        ) : error ? (
          <StateBox titulo="No pudimos cargar las transacciones" detalle={error} onRetry={() => cargar()} />
        ) : (
          <>
            <View style={adminStyles.grid}>
              <StatCard etiqueta="Ventas" titulo="Ventas registradas" valor={ventas.length} />
              <StatCard etiqueta="Monto" titulo="Monto vendido" valor={formatoCLP(montoVendido)} />
              <StatCard etiqueta="Finalizadas" titulo="Completadas" valor={completadas} />
              <StatCard etiqueta="Reversadas" titulo="Anuladas" valor={anuladas} />
              <StatCard etiqueta="Margen 5%" titulo="Utilidad proyectada" valor={formatoCLP(resumen.utilidadProyectada)} />
              <StatCard etiqueta="Devoluciones" titulo="Reintegrado devoluciones" valor={formatoCLP(resumen.capitalReintegrado)} />
            </View>

            <SectionTitle titulo="Historial de ventas" extra={`${ordenadas.length} ${ordenadas.length === 1 ? 'registro' : 'registros'}`} />
            <View style={styles.search}>
              <Ionicons name="search-outline" size={17} color={COLORS.textSecondary} />
              <TextInput
                style={styles.searchInput}
                value={busqueda}
                onChangeText={(t) => { setBusqueda(t); setPagina(1); }}
                placeholder="Buscar N°, cliente, vendedor o estado"
                placeholderTextColor={COLORS.textTertiary}
                autoCorrect={false}
              />
            </View>
            <SelectPicker
              title="Ordenar por"
              value={orden}
              options={ORDENES}
              onSelect={(id) => { setOrden(id); setPagina(1); }}
            />

            {visibles.length === 0 ? (
              <StateBox detalle={ventas.length === 0 ? 'Todavía no hay ventas registradas.' : 'No se encontraron transacciones.'} />
            ) : visibles.map((v) => (
              <TouchableOpacity
                key={v.id}
                activeOpacity={0.8}
                style={adminStyles.card}
                onPress={() => setSeleccionada(v)}
                accessibilityRole="button"
                accessibilityLabel={`Ver detalle de la venta ${v.id}`}
              >
                <View style={styles.cardHead}>
                  <Text style={styles.code}>Venta N° {v.id}</Text>
                  <View style={[styles.pill, { backgroundColor: ESTADOS[v.tipoEstado].backgroundColor }]}>
                    <Text style={[styles.pillText, { color: ESTADOS[v.tipoEstado].color }]}>● {v.estado}</Text>
                  </View>
                </View>
                <View style={styles.cardBody}>
                  <View style={styles.flex}>
                    <Text style={styles.client}>{v.cliente}</Text>
                    <Text style={adminStyles.muted}>Vende: {v.vendedor}</Text>
                    <Text style={adminStyles.muted}>{fechaCorta(v.fecha)} · {v.requiereDespacho ? 'Con despacho' : 'Sin despacho'}</Text>
                  </View>
                  <View style={styles.right}>
                    <Text style={styles.amount}>{formatoCLP(v.total)}</Text>
                    <Ionicons name="chevron-down" size={16} color={COLORS.primary} />
                  </View>
                </View>
              </TouchableOpacity>
            ))}

            {totalPaginas > 1 && (
              <View style={styles.pager}>
                <TouchableOpacity disabled={actual === 1} onPress={() => setPagina(actual - 1)} style={[styles.pageButton, actual === 1 && styles.disabled]} accessibilityLabel="Página anterior">
                  <Ionicons name="chevron-back" size={18} color={COLORS.textPrimary} />
                </TouchableOpacity>
                <Text style={adminStyles.muted}>Página {actual} de {totalPaginas}</Text>
                <TouchableOpacity disabled={actual === totalPaginas} onPress={() => setPagina(actual + 1)} style={[styles.pageButton, actual === totalPaginas && styles.disabled]} accessibilityLabel="Página siguiente">
                  <Ionicons name="chevron-forward" size={18} color={COLORS.textPrimary} />
                </TouchableOpacity>
              </View>
            )}
          </>
        )}
      </ScrollView>
      {seleccionada && <DetalleVenta venta={seleccionada} onClose={() => setSeleccionada(null)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.white, borderWidth: 1,
    borderColor: COLORS.border, borderRadius: 8, paddingHorizontal: 10, height: 42, marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 13.5, color: COLORS.textPrimary, paddingVertical: 0 },
  cardHead: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 10,
    borderBottomWidth: 1, borderBottomColor: COLORS.border, marginBottom: 10,
  },
  code: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
  pill: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { fontSize: 11, fontWeight: '700' },
  cardBody: { flexDirection: 'row', gap: 10 },
  client: { fontSize: 13.5, fontWeight: '700', color: COLORS.textPrimary },
  right: { alignItems: 'flex-end', justifyContent: 'space-between' },
  amount: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary },
  pager: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 14, marginTop: 6 },
  pageButton: { padding: 8, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  disabled: { opacity: 0.4 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.42)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: COLORS.white, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 18, maxHeight: '85%' },
  sheetHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sheetTitle: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 5 },
  detailLabel: { flex: 1, fontSize: 13, color: COLORS.textSecondary },
  detailValue: { flexShrink: 1, textAlign: 'right', fontSize: 13, color: COLORS.textPrimary, fontWeight: '600' },
  strong: { fontSize: 15.5, fontWeight: '800', color: COLORS.textPrimary },
  itemsTitle: { fontSize: 14, fontWeight: '800', color: COLORS.textPrimary, marginTop: 14, marginBottom: 4 },
  totals: { borderTopWidth: 1, borderTopColor: COLORS.border, marginTop: 10, paddingTop: 6, paddingBottom: 12 },
});
