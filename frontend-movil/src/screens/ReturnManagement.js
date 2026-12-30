import React, { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Action, ActivityList, ActivityPage, Filters, Stats, s, useActivity } from '../components/activity/ActivityUI';
import { ReturnDetails, Status } from '../components/activity/ReturnDetails';
import { APROBADA, PENDIENTE, RECHAZADA, listarSolicitudesVentas, resolverSolicitud } from '../services/returnService';
import { useStore } from '../context/StoreContext';

const filters = [['todas', 'Todas'], [PENDIENTE, 'Pendientes'], [APROBADA, 'Aprobadas'], [RECHAZADA, 'Rechazadas']];

export default function ReturnManagement({ onBack, onSearchCatalog }) {
  const state = useActivity(listarSolicitudesVentas);
  const { showToast } = useStore();
  const [filter, setFilter] = useState('todas');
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
    const selected = decision?.id === item.id;
    return (
      <View style={s.card}>
        <View style={s.row}>
          <View style={s.flex}>
            <Text style={s.name}>{item.producto}</Text>
            <Text style={s.meta}>Pedido #{item.venta} · {item.cliente}</Text>
          </View>
          <Status value={item.estado} />
        </View>
        <ReturnDetails item={item} />
        {item.estado === PENDIENTE && (selected ? (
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
              <View style={s.flex} key={status}>
                <Action label={status === APROBADA ? 'Aprobar' : 'Rechazar'} primary={status === APROBADA}
                  disabled={saving || state.loading} onPress={() => setDecision({ id: item.id, status })} />
              </View>
            ))}
          </View>
        ))}
      </View>
    );
  }

  return (
    <ActivityPage title="Gestión de devoluciones" subtitle="Solicitudes de tus clientes"
      onBack={onBack} onSearchCatalog={onSearchCatalog}>
      <ActivityList state={state} items={visible} renderItem={renderRequest}
        empty={items.length ? 'No hay solicitudes con este estado.' : 'Aún no recibes solicitudes de devolución.'}
        header={
          <View style={s.stack}>
            <Stats items={[['Pendientes', count(PENDIENTE)], ['Aprobadas', count(APROBADA)],
              ['Tasa de devolución', (state.data?.tasa ?? 0).toLocaleString('es-CL') + '%']]} />
            <Filters options={filters} value={filter} onChange={(next) => {
              if (!saving) { setDecision(null); setFilter(next); }
            }} />
          </View>
        } />
    </ActivityPage>
  );
}
