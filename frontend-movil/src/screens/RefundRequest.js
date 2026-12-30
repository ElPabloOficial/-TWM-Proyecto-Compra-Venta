import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Action, ActivityPage, s, useActivity } from '../components/activity/ActivityUI';
import ImagePickerCard from '../components/ImagePickerCard';
import SelectPicker from '../components/SelectPicker';
import { formatoCLP } from '../services/format';
import { fechaDevolucion, obtenerDatosVenta, productosDevolvibles, solicitarDevolucion } from '../services/returnService';
import { COLORS as C } from '../theme/colors';

const reasons = ['Producto defectuoso', 'No es lo que esperaba', 'Llegó incompleto', 'Producto equivocado', 'Otro']
  .map((nombre) => ({ id: nombre, nombre }));
function RequestForm({ lines, line, onSelect, onBack, onSent }) {
  const [sale, setSale] = useState(null);
  const { venta, producto, disponibles } = line;
  const info = sale?.id === venta ? sale : null;
  useEffect(() => {
    let active = true;
    obtenerDatosVenta(venta).then((data) => {
      if (active) setSale(data);
    }).catch(() => {
      // El historial permite solicitar la devolución aunque no se pueda leer la boleta.
      if (active) setSale(null);
    });
    return () => { active = false; };
  }, [venta]);

  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState('');
  const [type, setType] = useState('Reembolso');
  const [detail, setDetail] = useState('');
  const [picture, setPicture] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const unit = producto.precio == null ? null : producto.precio / producto.cantidad;
  const factor = 1 + (info?.iva ?? 0);
  const max = 200 - reason.length - 3;

  function selectProduct(value) {
    if (value === line.id) return;
    onSelect(value);
    setQty(1);
    setDetail('');
    setReason('');
    setPicture(null);
    setError('');
  }

  async function submit() {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await solicitarDevolucion(line, qty, type, reason, detail, picture);
      onSent(result.id);
    } catch (e) {
      setError(e.message || 'No se pudo enviar tu solicitud.');
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <View style={s.stack} pointerEvents={busy ? 'none' : 'auto'}>
      <View style={s.card}>
        {lines.length > 1 && (
          <SelectPicker compact title="Selecciona la compra y el producto" options={lines} value={line.id} onSelect={selectProduct} />
        )}
        <View style={s.row}>
          {producto.imagen ? <Image style={styles.photo} source={{ uri: producto.imagen }} /> : (
            <View style={styles.photo}><Ionicons name="cube-outline" color={C.textSecondary} size={26} /></View>
          )}
          <View style={s.flex}>
            <Text style={s.name}>{producto.nombre}</Text>
            <Text style={s.meta}>{info?.vendedor ? info.vendedor + ' · ' : ''}{producto.cantidad} {producto.cantidad === 1 ? 'unidad' : 'unidades'}</Text>
            {unit != null && <Text style={s.body}>{formatoCLP(unit * factor)} {info?.iva == null ? 'neto' : 'c/u'}</Text>}
          </View>
        </View>
        <View style={[s.row, styles.separator]}>
          <Text style={[s.body, s.flex]}>Unidades a devolver</Text>
          {disponibles <= 100 ? (
            <View style={{ minWidth: 108 }}>
              <SelectPicker compact title="Cantidad" value={qty} onSelect={setQty}
                options={Array.from({ length: disponibles }, (_, i) => ({ id: i + 1, nombre: (i + 1) + ' de ' + disponibles }))} />
            </View>
          ) : (
            <TextInput accessibilityLabel="Cantidad" keyboardType="number-pad" style={styles.detail}
              value={String(qty || '')} placeholder={'Máx. ' + disponibles}
              onChangeText={(v) => setQty(Math.min(disponibles, Number(v.replace(/\D/g, ''))))} />
          )}
        </View>
      </View>
      <View style={s.card}>
        <Text style={s.name}>Motivo de la devolución</Text>
        <SelectPicker compact title="Motivo" placeholder="Selecciona un motivo" value={reason}
          onSelect={setReason} options={reasons} />
        <Text style={s.name}>¿Qué prefieres?</Text>
        <View style={s.row}>
          {['Reembolso', 'Cambio'].map((choice) => (
            <TouchableOpacity key={choice} accessibilityRole="radio" accessibilityState={{ checked: type === choice }}
              style={[s.flex, s.action, choice === type && styles.chosen]} onPress={() => setType(choice)}>
              <Text style={choice === type ? s.link : s.body}>{choice}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {type === 'Reembolso' && (
          <>
            {unit != null && (
              <View style={s.row}>
                <Text style={[s.meta, s.flex]}>{info?.iva == null ? 'Subtotal sin IVA' : 'Monto a reembolsar'}</Text>
                <Text style={s.name}>{formatoCLP(producto.precio * qty / producto.cantidad * factor)}</Text>
              </View>
            )}
            <View style={s.row}>
              <Text style={s.meta}>Medio de pago</Text>
              <Text style={[s.body, styles.right]}>{info?.pago || 'No disponible'}</Text>
            </View>
          </>
        )}
      </View>
      <View style={s.card}>
        <Text style={s.name}>Detalle (opcional)</Text>
        <TextInput accessibilityLabel="Detalle opcional" placeholder="Cuéntanos qué ocurrió"
          placeholderTextColor={C.textSecondary} multiline style={styles.detail}
          value={detail} maxLength={max} onChangeText={setDetail} />
        {detail.length >= max - 20 && <Text style={s.meta}>{detail.length} / {max} caracteres</Text>}
        <ImagePickerCard compact key={line.id} title="Foto (opcional)" value={picture} onChange={setPicture} disabled={busy} />
      </View>
      {!!error && <Text style={s.link} accessibilityRole="alert">{error}</Text>}
      <View style={s.row}>
        <View style={s.flex}><Action label="Cancelar" disabled={busy} onPress={onBack} /></View>
        <View style={{ flex: 1.55 }}>
          <Action primary label={busy ? 'Enviando…' : 'Enviar solicitud'} disabled={busy || !qty || detail.length > max} onPress={submit} />
        </View>
      </View>
    </View>
  );
}

export default function RefundRequest({ onBack, onSearchCatalog, onTrack }) {
  const state = useActivity(productosDevolvibles);
  const [sent, setSent] = useState(null);
  const [id, setId] = useState(null);
  const line = state.data?.find((row) => row.id === id) ?? state.data?.[0];
  const subtitle = line ? ['Pedido #' + line.venta, fechaDevolucion(line.fecha)].filter(Boolean).join(' · ') : 'Elige un producto de tus compras';
  return (
    <ActivityPage title="Solicitar devolución" subtitle={subtitle}
      onBack={onBack} onSearchCatalog={onSearchCatalog}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        {sent ? (
          <View style={[s.card, s.notice]}>
            <Ionicons name="checkmark-circle" size={40} color={C.success} />
            <Text style={s.name}>Solicitud #{sent} enviada</Text>
            <Text style={s.body}>El vendedor revisará tu solicitud.</Text>
            <Action primary label="Ver seguimiento" onPress={onTrack} />
            <Action label="Volver" onPress={onBack} />
          </View>
        ) : state.loading ? <ActivityIndicator color={C.primary} /> : state.error ? (
          <View style={s.card}>
            <Text style={s.body}>{state.error}</Text>
            <Action label="Reintentar" onPress={state.reload} />
          </View>
        ) : !state.data.length ? (
          <View style={s.card}>
            <Text style={s.body}>No tienes productos con unidades disponibles para devolver.</Text>
            <Action label="Actualizar" onPress={state.reload} />
          </View>
        ) : <RequestForm line={line} onSelect={setId} lines={state.data} onBack={onBack} onSent={setSent} />}
      </ScrollView>
    </ActivityPage>
  );
}

const styles = StyleSheet.create({
  photo: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: C.surfaceMuted },
  chosen: { backgroundColor: '#FFF1F2', borderColor: C.primary },
  separator: { paddingTop: 10, borderTopWidth: 1, borderColor: C.border },
  right: { flex: 1, textAlign: 'right' },
  detail: { minHeight: 44, maxHeight: 100, textAlignVertical: 'top', borderRadius: 9, padding: 11,
    borderColor: C.border, borderWidth: 1, color: C.textPrimary, fontSize: 14 },
});
