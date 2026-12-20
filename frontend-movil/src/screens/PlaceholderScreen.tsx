import React, { type ComponentProps } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { TabKey } from '../types';
import { useStore } from '../context/StoreContext';
import { COLORS } from '../theme/colors';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

interface TabMeta {
  title: string;
  icon: IoniconName;
  description: string;
}

const META: Record<Exclude<TabKey, 'inicio'>, TabMeta> = {
  categorias: {
    title: 'Categorías',
    icon: 'grid-outline',
    description: 'Aquí se listarán las categorías desde el backend.',
  },
  favoritos: {
    title: 'Favoritos',
    icon: 'heart-outline',
    description: 'Aquí aparecerán los ítems guardados en tu lista de deseos.',
  },
  carrito: {
    title: 'Carrito',
    icon: 'cart-outline',
    description: 'Aquí se mostrarán los ítems de tu carrito.',
  },
  mas: {
    title: 'Más',
    icon: 'menu-outline',
    description: 'Accede a tu cuenta, pedidos y configuración.',
  },
};

interface PlaceholderScreenProps {
  tabKey: Exclude<TabKey, 'inicio'>;
  onGoHome: () => void;
}

export default function PlaceholderScreen({
  tabKey,
  onGoHome,
}: PlaceholderScreenProps) {
  const insets = useSafeAreaInsets();
  const { cartCount, favoriteKeys } = useStore();
  const info = META[tabKey] ?? META.categorias;

  const detalleExtra =
    tabKey === 'carrito' && cartCount > 0
      ? `Tienes ${cartCount} ${cartCount === 1 ? 'ítem' : 'ítems'} en el carrito.`
      : tabKey === 'favoritos' && favoriteKeys.length > 0
        ? `Tienes ${favoriteKeys.length} ${favoriteKeys.length === 1 ? 'favorito' : 'favoritos'} guardados.`
        : null;

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 10) + 10 }]}>
        <Text style={styles.headerTitle}>{info.title}</Text>
      </View>

      <View style={styles.body}>
        <Ionicons name={info.icon} size={38} color="#999999" style={styles.icon} />
        <Text style={styles.title}>{info.title}</Text>
        <Text style={styles.description}>{detalleExtra ?? info.description}</Text>

        <TouchableOpacity
          activeOpacity={0.8}
          style={styles.button}
          onPress={onGoHome}
        >
          <Text style={styles.buttonText}>Volver a Inicio</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.white,
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  icon: {
    marginBottom: 10,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  description: {
    fontSize: 13.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 18,
  },
  button: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 6,
  },
  buttonText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
});
