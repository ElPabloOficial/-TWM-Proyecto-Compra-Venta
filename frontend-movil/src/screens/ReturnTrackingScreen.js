import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Action, ActivityList, ActivityPage, s, useActivity } from '../components/activity/ActivityUI';
import { DetailRow, ProductPhoto, ReturnDetails, Status } from '../components/activity/ReturnDetails';
import { APROBADA, PENDIENTE, RECHAZADA, fechaDevolucion, listarMisDevoluciones, obtenerDatosVenta } from '../services/returnService';
import { enviarMensaje } from '../services/messageService';
import { formatoCLP } from '../services/format';
import { COLORS as C } from '../theme/colors';

const filters = [['todas', 'Todas'], [PENDIENTE, 'En revisión'], [APROBADA, 'Aprobadas'], [RECHAZADA, 'Rechazadas']];

function Progress({ status }) {
  const done = status !== PENDIENTE;
  const lastColor = status === APROBADA ? '#15803D' : C.primary;
  const steps = [
    ['Enviada', 'checkmark', C.primary],
    ['En revisión', done ? 'checkmark' : 'time-outline', C.primary],
    [done ? status : 'Resolución', !done ? 'ellipsis-horizontal' : status === APROBADA ? 'checkmark' : 'close',
      done ? lastColor : '#D1D5DB'],
  ];
  return (
    <View style={styles.progress}>
      <View style={[styles.line, done && { backgroundColor: lastColor }]} />
      <View style={[styles.line, styles.first]} />
      {steps.map(([label, icon, color]) => (
        <View style={styles.step} key={label}>
          <View style={[styles.dot, { backgroundColor: color }]}>
            <Ionicons name={icon} size={15} color={C.white} />
          </View>
          <Text style={s.meta}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

function Order({ id, onHistory }) {
  const load = useCallback(() => obtenerDatosVenta(id), [id]);
  const { loading, data, error, reload } = useActivity(load);
  if (loading) return <ActivityIndicator color={C.primary} />;
  return (
    <View style={[s.stack, styles.section]}>
      {error ? (
        <>
          <Text accessibilityRole="alert" style={s.body}>{error}</Text>
          <Action label="Reintentar" onPress={reload} />
        </>
      ) : (
        <>
          <Text style={s.name}>Pedido #{id}</Text>
          <DetailRow label="Fecha" value={fechaDevolucion(data.fecha)} />
          <DetailRow label="Estado" value={data.estado} />
          <DetailRow label="Vendedor" value={data.vendedor} />
          {data.lineas.map((line, index) => (
            <DetailRow key={index} label={'× ' + line.cantidad} value={line.nombre} />
          ))}
          {data.total != null && <DetailRow label="Total" value={formatoCLP(data.total)} />}
        </>
      )}
      <Action label="Mis compras" onPress={onHistory} />
    </View>
  );
}

function Message({ item, onMessages }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);

  async function send() {
    if (lock.current || !text.trim()) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await enviarMensaje(item.venta, text.trim());
      setSent(true);
    } catch (e) {
      lock.current = false;
      setError(e.message || 'No se pudo enviar el mensaje.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[s.stack, styles.section]}>
      <Text style={s.name}>{item.vendedor || 'Vendedor'} · Pedido #{item.venta}</Text>
      {sent ? <Text style={s.body}>Mensaje enviado</Text> : (
        <>
          <TextInput multiline editable={!busy} maxLength={200} style={styles.message} accessibilityLabel="Mensaje al vendedor"
            value={text} onChangeText={setText} placeholder="Escribe tu mensaje" placeholderTextColor={C.textSecondary} />
          {!!error && <Text style={s.body} accessibilityRole="alert">{error}</Text>}
          <Action primary label={busy ? 'Enviando…' : 'Enviar mensaje'} onPress={send} disabled={busy || !text.trim()} />
        </>
      )}
      <Action label="Mensajes" disabled={busy} onPress={onMessages} />
    </View>
  );
}

function TrackingCard({ item, expanded, toggle, onMessages, onHistory }) {
  const [section, setSection] = useState(null);
  const pending = item.estado === PENDIENTE;
  return (
    <View style={s.card}>
      <TouchableOpacity style={[s.row, styles.summary]} accessibilityRole="button" accessibilityState={{ expanded }}
        accessibilityLabel={'Devolución #' + item.id + ', ' + item.producto + ', ' + item.estado} onPress={toggle}>
        {expanded && <ProductPhoto uri={item.imagenProducto} />}
        <View style={s.flex}>
          <Text style={s.name}>{item.producto}</Text>
          <Text style={s.meta}>Devolución #{item.id}</Text>
          {expanded && <Text style={s.meta}>Pedido #{item.venta}</Text>}
        </View>
        <Status value={item.estado} />
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={C.textSecondary} />
      </TouchableOpacity>
      {expanded && (
        <>
          <View style={[styles.section, s.stack]}>
            <Text style={s.name}>{pending ? 'Estamos revisando tu solicitud' : 'Solicitud ' + item.estado.toLowerCase()}</Text>
            <Progress status={item.estado} />
            <ReturnDetails item={item} />
          </View>
          <View style={[s.row, styles.section]}>
            <TouchableOpacity accessibilityRole="button" hitSlop={6} accessibilityState={{ expanded: section === 'order' }}
              onPress={() => setSection(section === 'order' ? null : 'order')}>
              <Text style={styles.link}>{section === 'order' ? 'Ocultar pedido' : 'Ver el pedido'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.flex} accessibilityRole="button" hitSlop={6} accessibilityState={{ expanded: section === 'message' }}
              onPress={() => setSection(section === 'message' ? null : 'message')}>
              <Text style={[styles.link, { textAlign: 'right' }]}>{section === 'message' ? 'Cerrar mensaje' : 'Escribir al vendedor'}</Text>
            </TouchableOpacity>
          </View>
          {section === 'order' && <Order id={item.venta} onHistory={onHistory} />}
          {section === 'message' && <Message item={item} onMessages={onMessages} />}
        </>
      )}
    </View>
  );
}

export default function ReturnTrackingScreen({ onBack, onSearchCatalog, onHistory, onMessages, onRequest }) {
  const state = useActivity(listarMisDevoluciones);
  const [filter, setFilter] = useState('todas');
  const [selected, setSelected] = useState(undefined);
  const rows = state.data ?? [];
  const visible = rows.filter((row) => filter === 'todas' || row.estado === filter);
  const expandedId = selected === undefined ? visible.find((row) => row.estado === PENDIENTE)?.id : selected;

  return (
    <ActivityPage title="Seguimiento de devoluciones" onBack={onBack} onSearchCatalog={onSearchCatalog}>
      <ActivityList state={state} items={visible}
        empty={rows.length ? 'No hay solicitudes con este estado.' : 'Aún no has solicitado devoluciones.'}
        emptyAction={!rows.length && <Action label="Ver mis compras" onPress={onHistory} />}
        header={
          <View style={styles.filters}>
            {filters.map(([key, label]) => (
              <TouchableOpacity key={key} accessibilityRole="tab" accessibilityState={{ selected: filter === key }}
                style={[styles.tab, key === 'todas' && { flex: 0.7 }, filter === key && s.selected]}
                onPress={() => { setFilter(key); setSelected(undefined); }}>
                <Text style={[styles.tabText, filter === key && s.selectedText]} numberOfLines={1} adjustsFontSizeToFit>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        }
        footer={<Action label="Solicitar devolución" onPress={onRequest} />}
        renderItem={({ item }) => (
          <TrackingCard item={item} expanded={expandedId === item.id}
            toggle={() => setSelected(expandedId === item.id ? null : item.id)}
            onHistory={onHistory} onMessages={onMessages} />
        )} />
    </ActivityPage>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', gap: 4 },
  tab: { flex: 1, minHeight: 38, paddingHorizontal: 2, borderRadius: 20, backgroundColor: C.white,
    borderWidth: 1, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontSize: 12, fontWeight: '600', color: '#374151' },
  section: { paddingTop: 12, borderTopWidth: 1, borderColor: C.border },
  summary: { gap: 6, minHeight: 52 },
  progress: { flexDirection: 'row', marginVertical: 4 },
  step: { flex: 1, alignItems: 'center', gap: 5 },
  dot: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  line: { position: 'absolute', height: 2, top: 11, left: '50%', width: '33.33%', backgroundColor: '#D1D5DB' },
  first: { left: '16.67%', backgroundColor: C.primary },
  link: { fontSize: 13, color: C.primaryDark, fontWeight: '700', paddingVertical: 6 },
  message: { borderRadius: 10, borderWidth: 1, borderColor: C.border, color: C.textPrimary, padding: 10, minHeight: 68 },
});
