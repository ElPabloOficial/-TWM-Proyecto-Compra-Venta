import React, { useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { APROBADA, PENDIENTE, fechaDevolucion } from '../../services/returnService';
import { fechaLocal } from '../../services/profileService';
import { formatoCLP } from '../../services/format';
import { COLORS as C } from '../../theme/colors';
import { s } from './ActivityUI';

export function Status({ value, seller = false }) {
  const [color, backgroundColor] = value === PENDIENTE ? ['#854D0E', '#FEF3C7']
    : value === APROBADA ? ['#166534', '#DCFCE7'] : [C.primaryDark, C.accentSoft];
  return (
    <View style={[styles.badge, { backgroundColor }]}>
      <Text style={[styles.status, { color }]}>{seller && value === PENDIENTE ? 'Pendiente' : value}</Text>
    </View>
  );
}

export function ProductPhoto({ uri }) {
  return uri ? <Image style={styles.thumbnail} source={{ uri }} /> : (
    <View style={styles.thumbnail}><Ionicons name="cube-outline" color={C.textSecondary} size={25} /></View>
  );
}

export function Evidence({ uri, label = 'Ver evidencia', children }) {
  const [preview, setPreview] = useState(false);
  return (
    <>
      <View style={s.row}>
        <View style={s.flex}>
          {!!uri && (
            <TouchableOpacity style={styles.evidence} accessibilityRole="button" accessibilityState={{ expanded: preview }}
              onPress={() => setPreview(!preview)}>
              <Ionicons name="image-outline" size={18} color={C.primaryDark} />
              <Text style={[s.link, { flexShrink: 1, fontSize: 13 }]}>{preview ? 'Ocultar evidencia' : label}</Text>
            </TouchableOpacity>
          )}
        </View>
        {children}
      </View>
      {!!uri && preview && <Image source={{ uri }} accessibilityLabel="Evidencia de la solicitud"
        resizeMode="contain" style={styles.photo} />}
    </>
  );
}

export function SellerDetails({ item }) {
  const pending = item.estado === PENDIENTE;
  const [reason, ...detail] = String(item.motivo || 'Sin motivo').split(' · ');
  const type = item.cambio ? 'Cambio' : 'Reembolso';
  return (
    <View style={pending ? styles.details : { gap: 4 }}>
      {pending ? <Text style={s.name}>{reason}</Text> : <Text style={s.body}>Motivo: {reason}</Text>}
      {!!detail.length && <Text style={s.body}>{detail.join(' · ')}</Text>}
      {pending ? (
        <Evidence uri={item.imagenEvidencia}><Text style={s.meta}>{type}</Text></Evidence>
      ) : (
        <>
          <Text style={item.estado === APROBADA ? styles.approved : s.meta}>
            {type}{item.estado === APROBADA && !item.cambio && item.montoReintegrado != null
              ? ' · ' + formatoCLP(item.montoReintegrado) : ''}
            {item.fechaResolucion ? ' · ' + fechaLocal(item.fechaResolucion) : ''}
          </Text>
          {!!item.imagenEvidencia && <Evidence uri={item.imagenEvidencia} />}
        </>
      )}
    </View>
  );
}

export function DetailRow({ label, value }) {
  if (value == null || value === '') return null;
  return (
    <View style={s.row}>
      <Text style={s.meta}>{label}</Text>
      <Text style={[s.flex, styles.value]}>{value}</Text>
    </View>
  );
}

export function ReturnDetails({ item }) {
  return (
    <View style={{ gap: 8 }}>
      <DetailRow label="Solicitada el" value={fechaDevolucion(item.fechaSolicitud)} />
      <DetailRow label="Tipo" value={item.tipo} />
      <DetailRow label="Motivo" value={item.motivo} />
      {item.cantidad > 1 && <DetailRow label="Unidades" value={item.cantidad} />}
      <DetailRow label="Resuelta el" value={fechaDevolucion(item.fechaResolucion)} />
      {item.estado === APROBADA && !item.cambio && item.montoReintegrado != null && (
        <DetailRow label="Monto reintegrado" value={formatoCLP(item.montoReintegrado)} />
      )}
      {!!item.imagenEvidencia && <Evidence uri={item.imagenEvidencia} label="Ver foto adjunta" />}
    </View>
  );
}

const styles = StyleSheet.create({
  value: { fontSize: 13, lineHeight: 19, fontWeight: '600', textAlign: 'right', color: C.textPrimary },
  thumbnail: { width: 52, height: 52, borderRadius: 10, backgroundColor: C.surfaceMuted,
    alignItems: 'center', justifyContent: 'center' },
  approved: { color: '#166534', fontSize: 13, fontWeight: '600' },
  badge: { paddingVertical: 5, paddingHorizontal: 10, borderRadius: 16 },
  status: { fontWeight: '700', fontSize: 12 },
  details: { gap: 7, paddingTop: 10, borderTopWidth: 1, borderColor: C.border },
  evidence: { flexDirection: 'row', gap: 6, alignItems: 'center', minHeight: 40 },
  photo: { height: 240, width: '100%', backgroundColor: C.surfaceMuted, borderRadius: 10 },
});
