import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS as C } from '../../theme/colors';
import { fechaLocal } from '../../services/profileService';
import { s } from './ActivityUI';

export default function ReviewCard({ review }) {
  const { item, tipo, fecha, cliente, calificacion, comentario } = review;
  return (
    <View style={s.card}>
      <View style={s.row}>
        <View style={styles.icon}>
          <Ionicons name={tipo === 'servicio' ? 'construct-outline' : 'cube-outline'} size={20} color={C.primaryDark} />
        </View>
        <View style={s.flex}>
          <Text style={s.name}>{item}</Text>
          <Text style={s.meta}>{tipo === 'servicio' ? 'Servicio' : 'Producto'} · {fechaLocal(fecha)}</Text>
        </View>
      </View>
      <View style={s.row}>
        <View accessible accessibilityLabel={calificacion + ' de 5 estrellas'} style={styles.rating}>
          {[1, 2, 3, 4, 5].map((v) => (
            <Ionicons key={v} name={v <= calificacion ? 'star' : 'star-outline'} size={17}
              color={v <= calificacion ? C.primary : C.textTertiary} />
          ))}
        </View>
        {!!cliente && <Text style={[s.meta, s.flex]}>{cliente}</Text>}
      </View>
      <Text style={comentario ? s.body : s.meta}>{comentario || 'Sin comentario.'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.accentSoft,
    justifyContent: 'center', alignItems: 'center' },
  rating: { flexDirection: 'row', gap: 2 },
});
