import React from 'react';
import { StyleSheet, View } from 'react-native';
import { COLORS } from '../theme/colors';

interface ProductGridSkeletonProps {
  count?: number;
  cardWidth?: number;
}

export default function ProductGridSkeleton({
  count = 4,
  cardWidth,
}: ProductGridSkeletonProps) {
  return (
    <View style={styles.grid}>
      {Array.from({ length: count }).map((_, index) => (
        <View
          key={index}
          style={[styles.card, cardWidth ? { width: cardWidth } : null]}
        >
          <View style={styles.image} />
          <View style={styles.content}>
            <View style={[styles.line, { width: '48%', height: 10 }]} />
            <View style={[styles.line, { width: '90%', height: 13 }]} />
            <View style={[styles.line, { width: '65%', height: 13 }]} />
            <View style={[styles.line, { width: '52%', height: 16, marginVertical: 4 }]} />
            <View style={styles.button} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingHorizontal: 14,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  image: {
    height: 116,
    backgroundColor: '#E8E8E8',
  },
  content: {
    padding: 9,
    gap: 6,
  },
  line: {
    backgroundColor: '#E8E8E8',
    borderRadius: 4,
  },
  button: {
    height: 34,
    borderRadius: 6,
    backgroundColor: '#EDEDED',
  },
});
