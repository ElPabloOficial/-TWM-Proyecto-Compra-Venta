import React, { useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { APROBADA, PENDIENTE } from '../../services/returnService';
import { fechaLocal } from '../../services/profileService';
import { formatoCLP } from '../../services/format';
import { COLORS as C } from '../../theme/colors';
import { s } from './ActivityUI';

export function Status({ value }) {
  const [color, backgroundColor] = value === PENDIENTE ? ['#854D0E', '#FEF3C7']
    : value === APROBADA ? ['#166534', '#DCFCE7'] : [C.primaryDark, C.accentSoft];
  return (
    <View style={[styles.badge, { backgroundColor }]}>
      <Text style={[styles.status, { color }]}>{value}</Text>
    </View>
  );
}

export function ReturnDetails({ item }) {
  const [preview, setPreview] = useState(false);
  return (
    <View style={styles.details}>
      <Text style={s.meta}>Solicitud #{item.id} · {fechaLocal(item.fechaSolicitud)}</Text>
      <Text style={s.body}>{item.cantidad} {item.cantidad === 1 ? 'unidad' : 'unidades'} · {item.tipo}</Text>
      <Text style={s.body}><Text style={s.name}>Motivo   </Text>{item.motivo}</Text>
      {item.estado === PENDIENTE && !item.cambio && item.montoSugerido != null && (
        <Text style={s.name}>Reembolso estimado: {formatoCLP(item.montoSugerido)}</Text>
      )}
      {!!item.fechaResolucion && <Text style={s.meta}>Resuelta el {fechaLocal(item.fechaResolucion)}</Text>}
      {item.estado === APROBADA && !item.cambio && (
        <Text style={s.name}>Monto reintegrado: {formatoCLP(item.montoReintegrado)}</Text>
      )}
      {!!item.imagenEvidencia && (
        <>
          <TouchableOpacity style={styles.evidence} accessibilityRole="button" accessibilityState={{ expanded: preview }}
            onPress={() => setPreview(!preview)}>
            <Ionicons name="image-outline" size={18} color={C.primaryDark} />
            <Text style={s.link}>{preview ? 'Ocultar evidencia' : 'Ver evidencia'}</Text>
          </TouchableOpacity>
          {preview && <Image source={{ uri: item.imagenEvidencia }} accessibilityLabel="Evidencia de la solicitud"
            resizeMode="contain" style={styles.photo} />}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { paddingVertical: 5, paddingHorizontal: 10, borderRadius: 16 },
  status: { fontWeight: '700', fontSize: 12 },
  details: { gap: 7, paddingTop: 10, borderTopWidth: 1, borderColor: C.border },
  evidence: { flexDirection: 'row', gap: 6, alignItems: 'center', minHeight: 40 },
  photo: { height: 240, width: '100%', backgroundColor: C.surfaceMuted, borderRadius: 10 },
});
