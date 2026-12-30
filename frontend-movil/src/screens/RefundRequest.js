import React, { useRef, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Action, ActivityPage, Filters, s, useActivity } from '../components/activity/ActivityUI';
import ImagePickerCard from '../components/ImagePickerCard';
import SelectPicker from '../components/SelectPicker';
import { formatoCLP } from '../services/format';
import { fechaLocal } from '../services/profileService';
import { productosDevolvibles, solicitarDevolucion } from '../services/returnService';
import { COLORS as C } from '../theme/colors';

const reasons = ['Producto defectuoso', 'No es lo que esperaba', 'Llegó incompleto', 'Producto equivocado', 'Otro']
  .map((nombre) => ({ id: nombre, nombre }));
const choices = [['Reembolso', 'Reembolso'], ['Cambio', 'Cambio de producto']];

function RequestForm({ lines, onBack, onSent }) {
  const [id, setId] = useState(lines.length === 1 ? lines[0].id : '');
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState('');
  const [type, setType] = useState('Reembolso');
  const [detail, setDetail] = useState('');
  const [picture, setPicture] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const line = lines.find((item) => item.id === id);
  const max = 200 - reason.length - 3;

  function selectProduct(value) {
    if (value === id) return;
    setId(value);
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
        <Text style={s.name}>Compra y producto</Text>
        <SelectPicker title="Selecciona la compra y el producto" placeholder="Elegir un producto"
          options={lines} value={id} onSelect={selectProduct} />
        {line && (
          <>
            <View style={s.row}>
              {!!line.producto.imagen && <Image style={styles.photo} source={{ uri: line.producto.imagen }} />}
              <View style={s.flex}>
                <Text style={s.name}>{line.producto.nombre}</Text>
                <Text style={s.meta}>Pedido #{line.venta} · {fechaLocal(line.fecha)}</Text>
              </View>
            </View>
            <View style={s.row}>
              <View style={s.flex}>
                <Text style={s.body}>Cantidad</Text>
                <Text style={s.meta}>Disponibles: {line.disponibles}</Text>
              </View>
              {[-1, 1].map((delta) => {
                const disabled = qty + delta < 1 || qty + delta > line.disponibles;
                return (
                  <React.Fragment key={delta}>
                    {delta === 1 && <Text style={s.name}>{qty}</Text>}
                    <TouchableOpacity style={s.back} accessibilityRole="button" disabled={disabled}
                      accessibilityLabel={delta === 1 ? 'Aumentar cantidad' : 'Disminuir cantidad'}
                      onPress={() => setQty(qty + delta)}>
                      <Ionicons name={delta === 1 ? 'add' : 'remove'} color={disabled ? C.border : C.primaryDark} size={20} />
                    </TouchableOpacity>
                  </React.Fragment>
                );
              })}
            </View>
          </>
        )}
      </View>
      {line && (
        <>
          <View style={s.card}>
            <Text style={s.name}>Motivo de la devolución</Text>
            <SelectPicker title="Motivo" placeholder="Selecciona un motivo" value={reason}
              onSelect={setReason} options={reasons} />
            <TextInput accessibilityLabel="Detalle opcional" placeholder="Agrega un detalle (opcional)"
              placeholderTextColor={C.textSecondary} multiline style={styles.detail}
              value={detail} maxLength={max} onChangeText={setDetail} />
            <Text style={detail.length > max ? s.link : s.meta}>{detail.length} / {max} caracteres</Text>
          </View>
          <ImagePickerCard key={id} title="Evidencia (opcional)" value={picture} onChange={setPicture} disabled={busy} />
          <View style={s.card}>
            <Text style={s.name}>¿Qué prefieres?</Text>
            <Filters options={choices} value={type} onChange={setType} />
            {type === 'Cambio' ? <Text style={s.body}>Solicitas el cambio de {qty} unidad(es).</Text> : (
              <>
                {line.producto.precio != null && (
                  <Text style={s.body}>Subtotal: {formatoCLP(line.producto.precio * qty / line.producto.cantidad)}</Text>
                )}
                <Text style={s.meta}>El importe final se calcula con el IVA de la compra al aprobarse la solicitud.</Text>
              </>
            )}
          </View>
          {!!error && <Text style={s.link} accessibilityRole="alert">{error}</Text>}
          <Action primary label={busy ? 'Enviando…' : 'Enviar solicitud'} disabled={busy || detail.length > max} onPress={submit} />
          <Action label="Cancelar" disabled={busy} onPress={onBack} />
        </>
      )}
    </View>
  );
}

export default function RefundRequest({ onBack, onSearchCatalog, onTrack }) {
  const state = useActivity(productosDevolvibles);
  const [sent, setSent] = useState(null);
  return (
    <ActivityPage title="Solicitar devolución" subtitle="Elige un producto de tus compras"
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
        ) : <RequestForm lines={state.data} onBack={onBack} onSent={setSent} />}
      </ScrollView>
    </ActivityPage>
  );
}

const styles = StyleSheet.create({
  photo: { width: 60, height: 60, borderRadius: 10, backgroundColor: C.surfaceMuted },
  detail: { minHeight: 82, textAlignVertical: 'top', borderRadius: 9, padding: 11,
    borderColor: C.border, borderWidth: 1, color: C.textPrimary, fontSize: 14 },
});
