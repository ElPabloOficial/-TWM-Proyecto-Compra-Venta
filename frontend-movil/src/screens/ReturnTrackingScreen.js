import React, { useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Action, ActivityList, ActivityPage, Filters, s, useActivity } from '../components/activity/ActivityUI';
import { ReturnDetails, Status } from '../components/activity/ReturnDetails';
import { APROBADA, PENDIENTE, RECHAZADA, listarMisDevoluciones } from '../services/returnService';
import { fechaLocal } from '../services/profileService';
import { COLORS as C } from '../theme/colors';

const filters = [['todas', 'Todas'], [PENDIENTE, 'En revisión'], [APROBADA, 'Aprobadas'], [RECHAZADA, 'Rechazadas']];

function Progress({ item }) {
  const done = item.estado !== PENDIENTE;
  const rejected = item.estado === RECHAZADA;
  const steps = [
    ['Solicitud', 'checkmark', C.success],
    ['Revisión', done ? 'checkmark' : 'time-outline', done ? C.success : '#A16207'],
    [done ? item.estado : 'Resolución', rejected ? 'close' : done ? 'checkmark' : 'ellipsis-horizontal',
      rejected ? C.primaryDark : done ? C.success : C.textTertiary],
  ];
  return (
    <View style={styles.progress}>
      {steps.map(([label, icon, color], index) => (
        <View style={styles.step} key={label}>
          {index > 0 && <View style={[styles.line, { backgroundColor: color }]} />}
          <View style={[styles.dot, { backgroundColor: color }]}>
            <Ionicons name={icon} size={16} color={C.white} />
          </View>
          <Text style={s.meta}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

function TrackingCard({ item, onMessages, onHistory }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <View style={s.card}>
      <View style={s.row}>
        <Text style={[s.meta, s.flex]}>Pedido #{item.venta} · {fechaLocal(item.fechaSolicitud)}</Text>
        <Status value={item.estado} />
      </View>
      <View style={s.row}>
        {item.imagenProducto ? (
          <Image style={styles.image} source={{ uri: item.imagenProducto }} />
        ) : (
          <View style={styles.image}><Ionicons name="cube-outline" color={C.textSecondary} size={24} /></View>
        )}
        <View style={s.flex}>
          <Text style={s.name}>{item.producto}</Text>
          <Text style={s.meta}>{item.tipo} · {item.vendedor}</Text>
        </View>
      </View>
      <Progress item={item} />
      <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded }}
        onPress={() => setExpanded(!expanded)} style={styles.toggle}>
        <Text style={s.link}>{expanded ? 'Ocultar detalles' : 'Ver detalles'}</Text>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={C.primaryDark} />
      </TouchableOpacity>
      {expanded && (
        <>
          <ReturnDetails item={item} />
          <View style={s.row}>
            <View style={s.flex}><Action label="Mis compras" onPress={onHistory} /></View>
            <View style={s.flex}><Action label="Mensajes" onPress={onMessages} /></View>
          </View>
        </>
      )}
    </View>
  );
}

export default function ReturnTrackingScreen({ onBack, onSearchCatalog, onHistory, onMessages, onRequest }) {
  const state = useActivity(listarMisDevoluciones);
  const [filter, setFilter] = useState('todas');
  const rows = state.data ?? [];
  const shown = (status) => rows.filter((row) => status === 'todas' || row.estado === status);

  return (
    <ActivityPage title="Seguimiento de devoluciones" subtitle="Consulta el estado de tus solicitudes"
      onBack={onBack} onSearchCatalog={onSearchCatalog}>
      <ActivityList state={state} items={shown(filter)}
        empty={rows.length ? 'No hay solicitudes con este estado.' : 'Aún no has solicitado devoluciones.'}
        emptyAction={!rows.length && <Action label="Ver mis compras" onPress={onHistory} />}
        header={
          <View style={s.stack}>
            <Action primary label="Solicitar devolución" onPress={onRequest} />
            <Filters value={filter} onChange={setFilter}
              options={filters.map(([key, label]) => [key, label + ' (' + shown(key).length + ')'])} />
          </View>
        }
        renderItem={({ item }) => <TrackingCard item={item} onHistory={onHistory} onMessages={onMessages} />} />
    </ActivityPage>
  );
}

const styles = StyleSheet.create({
  image: { width: 50, height: 50, backgroundColor: C.surfaceMuted, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center' },
  progress: { flexDirection: 'row', paddingTop: 6 },
  step: { flex: 1, alignItems: 'center', gap: 5 },
  dot: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  line: { position: 'absolute', height: 2, top: 11, right: '50%', width: '100%', opacity: 0.4 },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, minHeight: 40 },
});
