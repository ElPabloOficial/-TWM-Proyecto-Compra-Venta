import React, { useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Action, ActivityList, ActivityPage, Filters, Stats, s, useActivity } from '../components/activity/ActivityUI';
import { Ionicons } from '@expo/vector-icons';
import { formatoCLP } from '../services/format';
import { COLORS as C } from '../theme/colors';
import { ProductPhoto, SellerDetails, Status } from '../components/activity/ReturnDetails';
import { APROBADA, PENDIENTE, RECHAZADA, listarSolicitudesVentas, resolverSolicitud } from '../services/returnService';
import { useStore } from '../context/StoreContext';

const filters = [['todas', 'Todas'], [PENDIENTE, 'Pendientes'], [APROBADA, 'Aprobadas'], [RECHAZADA, 'Rechazadas']];

export default function ReturnManagement({ onBack, onSearchCatalog }) {
  const state = useActivity(listarSolicitudesVentas);
  const { showToast } = useStore();
  const [filter, setFilter] = useState('todas');
  const [showFilters, setShowFilters] = useState(false);
  const [decision, setDecision] = useState(null);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const items = state.data?.items ?? [];
  const visible = items.filter((item) => filter === 'todas' || item.estado === filter);
  const count = (status) => items.filter((i) => i.estado === status).length;

  async function confirm(item) {
    if (lock.current || state.loading || decision?.id !== item.id) return;
    lock.current = true;
    setSaving(true);
    try {
      await resolverSolicitud(item, decision.status);
      showToast(decision.status === APROBADA ? 'Devolución aprobada' : 'Devolución rechazada', 'success');
    } catch (e) {
      showToast(e.message || 'No se pudo resolver la solicitud.', 'error');
    } finally {
      setDecision(null);
      setSaving(false);
      lock.current = false;
      state.reload();
    }
  }

  function renderRequest({ item }) {
    const pending = item.estado === PENDIENTE;
    const quantity = item.cantidad + (item.cantidad === 1 ? ' unidad' : ' unidades');
    const selected = decision?.id === item.id;
    return (
      <View style={s.card}>
        <View style={s.row}>
          {pending && <ProductPhoto uri={item.imagenProducto} />}
          <View style={s.flex}>
            <Text style={s.name}>{item.producto}</Text>
            <Text style={s.meta}>Pedido #{item.venta} · {item.cliente}{!pending ? ' · ' + quantity : ''}</Text>
            {pending && (
              <Text style={s.meta}>
                {quantity}{!item.cambio && item.montoSugerido != null ? ' · ' + formatoCLP(item.montoSugerido) : ''}
              </Text>
            )}
          </View>
          <Status seller value={item.estado} />
        </View>
        <SellerDetails item={item} />
        {pending && (selected ? (
          <>
            <Text style={s.body}>
              ¿Confirmas que quieres {decision.status === APROBADA ? 'aprobar' : 'rechazar'} la solicitud #{item.id}?
              Esta decisión es definitiva.
            </Text>
            <View style={s.row}>
              <Action label="Cancelar" disabled={saving} onPress={() => setDecision(null)} />
              <View style={s.flex}>
                <Action primary label={saving ? 'Guardando…' : 'Confirmar'} disabled={saving || state.loading}
                  onPress={() => confirm(item)} />
              </View>
            </View>
          </>
        ) : (
          <View style={s.row}>
            {[RECHAZADA, APROBADA].map((status) => (
              <TouchableOpacity key={status} accessibilityRole="button" disabled={saving || state.loading}
                style={[s.flex, s.action, status === APROBADA ? styles.approve : styles.reject, (saving || state.loading) && s.disabled]}
                onPress={() => setDecision({ id: item.id, status })}>
                <Text style={[s.link, status === APROBADA && styles.approveText]}>
                  {status === APROBADA ? 'Aprobar' : 'Rechazar'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        ))}
      </View>
    );
  }

  return (
    <ActivityPage seller title="Gestión de devoluciones" subtitle="Revisa las solicitudes de tus clientes."
      onBack={onBack} onSearchCatalog={onSearchCatalog}>
      <ActivityList state={state} items={visible} renderItem={renderRequest}
        empty={items.length ? 'No hay solicitudes con este estado.' : 'Aún no recibes solicitudes de devolución.'}
        header={
          <View style={s.stack}>
            <Stats items={[['Pendientes', count(PENDIENTE)], ['Aprobadas', count(APROBADA)],
              ['Tasa de dev.', (state.data?.tasa ?? 0).toLocaleString('es-CL') + '%']]} />
            <View style={s.row}>
              <Text style={[s.name, s.flex]}>Solicitudes</Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Filtrar solicitudes" hitSlop={8}
                accessibilityState={{ expanded: showFilters }} onPress={() => setShowFilters(!showFilters)} style={s.row}>
                <Text style={s.meta}>
                  {filter === 'todas' ? items.length + ' en total' : visible.length + ' · ' + filters.find(([id]) => id === filter)[1]}
                </Text>
                <Ionicons name="options-outline" size={18} color={C.textSecondary} />
              </TouchableOpacity>
            </View>
            {showFilters && (
              <Filters options={filters} value={filter} onChange={(next) => {
                if (!saving) { setDecision(null); setFilter(next); setShowFilters(false); }
              }} />
            )}
          </View>
        } />
    </ActivityPage>
  );
}

const styles = StyleSheet.create({
  approve: { backgroundColor: '#DCFCE7', borderColor: '#DCFCE7' },
  approveText: { color: '#166534' },
  reject: { backgroundColor: '#FFF1F2', borderColor: '#FFF1F2' },
});
