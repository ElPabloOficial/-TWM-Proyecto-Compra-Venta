import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS as C } from '../../theme/colors';
import { fechaLocal } from '../../services/profileService';
import { s } from './ActivityUI';

export default function ReviewCard({ review }) {
  const { item, tipo, fecha, cliente, calificacion, comentario } = review;
  const service = tipo === 'servicio';
  return (
    <View style={[s.card, styles.card]}>
      <View style={s.row}>
        <Text style={[s.name, s.flex]}>{item}</Text>
        <Text style={s.meta}>{fechaLocal(fecha)}</Text>
      </View>
      <View style={s.row}>
        <View style={[styles.tag, service && styles.service]}>
          <Text style={[styles.type, service && styles.serviceText]}>{service ? 'Servicio' : 'Producto'}</Text>
        </View>
        <Text style={[s.flex, s.meta]} numberOfLines={1}>{cliente ?? ''}</Text>
        <View accessible accessibilityLabel={calificacion + ' de 5 estrellas'} style={styles.rating}>
          {[1, 2, 3, 4, 5].map((v) => (
            <Ionicons key={v} name={v <= calificacion ? 'star' : 'star-outline'} size={16} color={C.primary} />
          ))}
        </View>
      </View>
      <Text style={[comentario ? s.body : s.meta, styles.comment]}>{comentario || 'Sin comentario.'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { minHeight: 146, padding: 16, gap: 8 },
  tag: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 14, backgroundColor: '#FFF1F2' },
  type: { fontWeight: '600', fontSize: 11, color: C.primaryDark },
  service: { backgroundColor: '#EDE9FE' },
  serviceText: { color: '#4338A0' },
  rating: { flexDirection: 'row', gap: 1 },
  comment: { marginTop: 4, lineHeight: 20 },
});
