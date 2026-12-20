import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { CatalogItem } from '../types';
import { COLORS } from '../theme/colors';
import { formatoCLP } from '../services/format';

interface ProductCardProps {
  item: CatalogItem;
  isFavorite: boolean;
  onToggleFavorite?: (item: CatalogItem) => void;
  onAddToCart?: (item: CatalogItem) => void;
  onPressItem?: (item: CatalogItem) => void;
  cardWidth?: number;
}

// Tarjeta de producto/servicio con los campos entregados por GET /api/catalogo
export default function ProductCard({
  item,
  isFavorite,
  onToggleFavorite,
  onAddToCart,
  onPressItem,
  cardWidth,
}: ProductCardProps) {
  const imageSource = item.imagenUrl ? { uri: item.imagenUrl } : null;
  const hasPrice = item.precio !== null && item.precio !== undefined;
  const hasOffer = hasPrice && item.precioAnterior !== null && item.descuentoPct > 0;

  return (
    <View style={[styles.card, cardWidth ? { width: cardWidth } : null]}>
      <View style={styles.imageContainer}>
        <TouchableOpacity
          activeOpacity={0.9}
          style={styles.imageTapArea}
          onPress={() => onPressItem?.(item)}
          accessibilityRole="button"
          accessibilityLabel={`Ver ${item.nombre}`}
        >
          {imageSource ? (
            <Image
              source={imageSource}
              style={styles.image}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Ionicons
                name={item.tipo === 'servicio' ? 'construct-outline' : 'image-outline'}
                size={30}
                color="#B0B0B0"
              />
            </View>
          )}
        </TouchableOpacity>

        {/* BACKEND: alterna favorito en /api/wishlist (ver StoreContext.toggleFavorite) */}
        <TouchableOpacity
          activeOpacity={0.75}
          style={styles.favoriteButton}
          onPress={() => onToggleFavorite?.(item)}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          accessibilityRole="button"
          accessibilityLabel={
            isFavorite
              ? `Quitar ${item.nombre} de favoritos`
              : `Agregar ${item.nombre} a favoritos`
          }
        >
          <Ionicons
            name={isFavorite ? 'heart' : 'heart-outline'}
            size={18}
            color={isFavorite ? COLORS.primary : '#555555'}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => onPressItem?.(item)}
          accessibilityRole="button"
        >
          <Text style={styles.category} numberOfLines={1}>
            {item.categoria || (item.tipo === 'servicio' ? 'Servicio' : 'Producto')}
          </Text>

          <Text style={styles.title} numberOfLines={2}>
            {item.nombre}
          </Text>

          <View style={styles.priceBlock}>
            <Text
              style={[styles.price, !hasPrice && styles.priceConsult]}
              numberOfLines={1}
            >
              {hasPrice ? formatoCLP(item.precio) : 'Consultar precio'}
            </Text>

            {hasOffer && (
              <View style={styles.offerRow}>
                <Text style={styles.oldPrice}>{formatoCLP(item.precioAnterior)}</Text>
                <Text style={styles.discount}>-{item.descuentoPct}%</Text>
              </View>
            )}
          </View>
        </TouchableOpacity>

        {/* BACKEND: agrega al carrito en POST /api/carrito/agregar (ver StoreContext.addToCart) */}
        <TouchableOpacity
          activeOpacity={0.8}
          style={[styles.addButton, !hasPrice && styles.detailButton]}
          onPress={() => (hasPrice ? onAddToCart?.(item) : onPressItem?.(item))}
          accessibilityRole="button"
        >
          <Text style={[styles.addButtonText, !hasPrice && styles.detailButtonText]}>
            {hasPrice ? 'Agregar al carro' : 'Ver detalle'}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  imageContainer: {
    height: 116,
    backgroundColor: COLORS.imagePlaceholder,
    position: 'relative',
  },
  imageTapArea: {
    flex: 1,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.imagePlaceholder,
  },
  favoriteButton: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: 9,
  },
  category: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  title: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
    lineHeight: 17,
    minHeight: 34,
    marginBottom: 5,
  },
  priceBlock: {
    minHeight: 36,
    justifyContent: 'center',
    marginBottom: 8,
  },
  price: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  priceConsult: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  offerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 1,
  },
  oldPrice: {
    fontSize: 11,
    color: COLORS.textTertiary,
    textDecorationLine: 'line-through',
  },
  discount: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.success,
  },
  addButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 6,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.white,
  },
  detailButton: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  detailButtonText: {
    color: COLORS.textPrimary,
  },
});
