import React, { useState } from 'react';
import { TouchableOpacity, View } from 'react-native';
import { ActivityList, ActivityPage, Action, Filters, Stats, s, useActivity } from '../components/activity/ActivityUI';
import ReviewCard from '../components/activity/ReviewCard';
import { listarEscritas, promedio } from '../services/reviewService';

const types = [['todas', 'Todas'], ['producto', 'Productos'], ['servicio', 'Servicios']];

export default function MyReviewsScreen({ onBack, onSearchCatalog, onOpenItem }) {
  const state = useActivity(listarEscritas);
  const [type, setType] = useState('todas');
  const reviews = state.data ?? [];
  const visible = type === 'todas' ? reviews : reviews.filter((r) => r.tipo === type);

  return (
    <ActivityPage title="Mis reseñas" subtitle="Opiniones que escribiste sobre tus compras"
      onBack={onBack} onSearchCatalog={onSearchCatalog}>
      <ActivityList state={state} items={visible}
        empty={reviews.length ? 'No tienes reseñas en esta categoría.' : 'Aún no has escrito reseñas.'}
        emptyAction={!reviews.length && <Action label="Explorar catálogo" onPress={() => onSearchCatalog({})} />}
        header={
          <View style={s.stack}>
            <Stats items={[['Reseñas escritas', reviews.length], ['Calificación promedio', promedio(reviews), true]]} />
            <Filters options={types} value={type} onChange={setType} />
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity accessibilityRole="button" accessibilityHint={item.tipo === 'servicio' ? 'Ver servicio' : 'Ver producto'}
            onPress={() => onOpenItem({ tipo: item.tipo, id: item.id_item })}>
            <ReviewCard review={item} />
          </TouchableOpacity>
        )} />
    </ActivityPage>
  );
}
