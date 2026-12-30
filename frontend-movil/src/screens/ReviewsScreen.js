import React, { useMemo, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { ActivityList, ActivityPage, Stats, s, useActivity } from '../components/activity/ActivityUI';
import SelectPicker from '../components/SelectPicker';
import ReviewCard from '../components/activity/ReviewCard';
import { filtrarResenas, listarRecibidas, promedio } from '../services/reviewService';

const orders = [
  { id: 'recientes', nombre: 'Más recientes' },
  { id: 'mejor', nombre: 'Mejor calificadas' },
  { id: 'peor', nombre: 'Peor calificadas' },
];
const ratings = [
  { id: 0, nombre: 'Todas las estrellas' },
  ...[5, 4, 3, 2, 1].map((id) => ({ id, nombre: id === 1 ? '1 estrella' : id + ' estrellas' })),
];

export default function ReviewsScreen({ onBack, onSearchCatalog }) {
  const state = useActivity(listarRecibidas);
  const [stars, setStars] = useState(0);
  const [order, setOrder] = useState('recientes');
  const rows = state.data ?? [];
  const visible = useMemo(() => filtrarResenas(rows, stars, order), [rows, stars, order]);

  return (
    <ActivityPage seller title="Gestión de reseñas" subtitle="Opiniones de tus clientes sobre productos y servicios."
      onBack={onBack} onSearchCatalog={onSearchCatalog}>
      <ActivityList state={state} items={visible} renderItem={({ item }) => <ReviewCard review={item} />}
        empty={rows.length ? 'No hay reseñas con esa calificación.' : 'Aún no recibes reseñas en tus publicaciones.'}
        header={
          <View style={s.stack}>
            <Stats items={[['Total de reseñas', rows.length], ['Calificación promedio', promedio(rows), true]]} />
            <View style={s.row}>
              <Text style={[s.name, s.flex]}>Reseñas</Text>
              <TouchableOpacity hitSlop={8} accessibilityRole="button"
                onPress={() => { setStars(0); setOrder('recientes'); }}>
                <Text style={s.link}>Ver todas</Text>
              </TouchableOpacity>
            </View>
            <View style={s.row}>
              <View style={s.flex}>
                <SelectPicker compact title="Ordenar" options={orders} value={order} onSelect={setOrder} />
              </View>
              <View style={{ flex: 1.15 }}>
                <SelectPicker compact title="Calificación" options={ratings} value={stars} onSelect={setStars} />
              </View>
            </View>
          </View>
        } />
    </ActivityPage>
  );
}
