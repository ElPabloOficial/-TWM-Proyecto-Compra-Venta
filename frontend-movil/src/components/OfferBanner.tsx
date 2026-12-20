import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { CatalogItem } from '../types';
import { COLORS } from '../theme/colors';
import { formatoCLP } from '../services/format';

interface OfferBannerProps {
  oferta: CatalogItem | null;
  onPressOffer?: (oferta: CatalogItem) => void;
  onPressSeeOffers?: () => void;
}

// Banner principal alimentado por la oferta con mayor descuento de GET /api/catalogo
export default function OfferBanner({
  oferta,
  onPressOffer,
  onPressSeeOffers,
}: OfferBannerProps) {
  const imageSource = oferta?.imagenUrl ? { uri: oferta.imagenUrl } : null;

  return (
    <View style={styles.card}>
      <View style={styles.leftColumn}>
        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.infoTapArea}
          onPress={() => (oferta ? onPressOffer?.(oferta) : onPressSeeOffers?.())}
          accessibilityRole="button"
        >
          <Text style={styles.badge}>
            {oferta ? 'OFERTA DEL DÍA' : 'CATÁLOGO'}
          </Text>

          {oferta ? (
            <>
              <Text style={styles.title} numberOfLines={1}>
                Hasta {oferta.descuentoPct}% OFF
              </Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {oferta.nombre}
              </Text>

              <View style={styles.priceRow}>
                <Text style={styles.currentPrice}>{formatoCLP(oferta.precio)}</Text>
                {oferta.precioAnterior !== null && (
                  <Text style={styles.oldPrice}>{formatoCLP(oferta.precioAnterior)}</Text>
                )}
              </View>
            </>
          ) : (
            <>
              <Text style={styles.titleFallback} numberOfLines={2}>
                Productos y servicios de tu comunidad
              </Text>
              <Text style={styles.subtitle} numberOfLines={2}>
                Explora el catálogo disponible.
              </Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.75}
          style={styles.linkRow}
          onPress={onPressSeeOffers}
          hitSlop={{ top: 8, bottom: 8, left: 4, right: 12 }}
          accessibilityRole="button"
        >
          <Text style={styles.linkText}>
            {oferta ? 'Ver ofertas' : 'Ver catálogo'}
          </Text>
          <Ionicons name="arrow-forward" size={14} color={COLORS.white} />
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        activeOpacity={0.9}
        style={styles.mediaBox}
        onPress={() => (oferta ? onPressOffer?.(oferta) : onPressSeeOffers?.())}
        accessibilityRole="button"
        accessibilityLabel={oferta ? `Ver ${oferta.nombre}` : 'Ver catálogo'}
      >
        {imageSource ? (
          <Image
            source={imageSource}
            style={styles.productImage}
            resizeMode="cover"
          />
        ) : (
          <Ionicons name="pricetag-outline" size={38} color={COLORS.primaryDark} />
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 14,
    marginTop: 12,
    marginBottom: 14,
    backgroundColor: COLORS.primaryDark,
    borderRadius: 10,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  leftColumn: {
    flex: 1,
    alignItems: 'flex-start',
  },
  infoTapArea: {
    alignSelf: 'stretch',
    alignItems: 'flex-start',
  },
  badge: {
    backgroundColor: COLORS.white,
    color: COLORS.primaryDark,
    fontSize: 10,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  title: {
    fontSize: 21,
    fontWeight: '700',
    color: COLORS.white,
    marginBottom: 2,
  },
  titleFallback: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.white,
    lineHeight: 21,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 6,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginBottom: 10,
  },
  currentPrice: {
    fontSize: 19,
    fontWeight: '700',
    color: COLORS.white,
  },
  oldPrice: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
    textDecorationLine: 'line-through',
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  linkText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.white,
  },
  mediaBox: {
    width: 96,
    height: 96,
    borderRadius: 8,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
});
