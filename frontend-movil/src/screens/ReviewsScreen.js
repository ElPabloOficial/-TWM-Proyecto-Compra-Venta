import React, { useMemo, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { ActivityList, ActivityPage, Filters, Stats, s, useActivity } from '../components/activity/ActivityUI';
import ReviewCard from '../components/activity/ReviewCard';
import { filtrarResenas, listarRecibidas, promedio } from '../services/reviewService';

const orders = [['recientes', 'Recientes'], ['mejor', 'Mejores'], ['peor', 'Peores']];
const ratings = [[0, 'Todas'], ...[5, 4, 3, 2, 1].map((n) => [n, n + ' ★'])];

export default function ReviewsScreen({ onBack, onSearchCatalog }) {
  const state = useActivity(listarRecibidas);
  const [stars, setStars] = useState(0);
  const [order, setOrder] = useState('recientes');
  const rows = state.data ?? [];
  const visible = useMemo(() => filtrarResenas(rows, stars, order), [rows, stars, order]);

  return (
    <ActivityPage title="Reseñas recibidas" subtitle="Opiniones sobre tus productos y servicios"
      onBack={onBack} onSearchCatalog={onSearchCatalog}>
      <ActivityList state={state} items={visible} renderItem={({ item }) => <ReviewCard review={item} />}
        empty={rows.length ? 'No hay reseñas con esa calificación.' : 'Aún no recibes reseñas en tus publicaciones.'}
        header={
          <View style={s.stack}>
            <Stats items={[['Total de reseñas', rows.length], ['Promedio', promedio(rows) + ' / 5']]} />
            <View style={s.row}>
              <Text style={[s.name, s.flex]}>Reseñas ({visible.length})</Text>
              <TouchableOpacity hitSlop={8} accessibilityRole="button"
                onPress={() => { setStars(0); setOrder('recientes'); }}>
                <Text style={s.link}>Ver todas</Text>
              </TouchableOpacity>
            </View>
            <Filters options={ratings} value={stars} onChange={setStars} />
            <Filters options={orders} value={order} onChange={setOrder} />
          </View>
        } />
    </ActivityPage>
  );
}
