import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../theme/colors';

export default function SelectPicker({
  placeholder,
  title,
  value,
  options = [],
  onSelect,
  disabled = false,
  hasError = false,
  compact = false,
  soft = false,
}) {
  const insets = useSafeAreaInsets();
  const [abierto, setAbierto] = useState(false);
  const [filtro, setFiltro] = useState('');

  const selectedLabel = useMemo(() => {
    const found = options.find((o) => String(o.id) === String(value));
    return found ? found.nombre : '';
  }, [options, value]);

  const filtradas = useMemo(() => {
    const q = filtro.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.nombre.toLowerCase().includes(q));
  }, [options, filtro]);

  const handleClose = () => {
    setAbierto(false);
    setFiltro('');
  };

  return (
    <>
      <TouchableOpacity
        activeOpacity={0.75}
        style={[
          styles.trigger,
          compact && styles.triggerCompact,
          soft && styles.triggerSoft,
          disabled && styles.triggerDisabled,
          hasError && styles.triggerError,
        ]}
        onPress={() => !disabled && setAbierto(true)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={title || placeholder}
      >
        <Text
          style={[
            styles.triggerText,
            compact && styles.triggerTextCompact,
            !selectedLabel && styles.placeholderText,
          ]}
          numberOfLines={1}
        >
          {selectedLabel || placeholder}
        </Text>
        <Ionicons
          name="chevron-down"
          size={compact ? 14 : 16}
          color={disabled ? COLORS.textTertiary : COLORS.textSecondary}
        />
      </TouchableOpacity>

      <Modal
        visible={abierto}
        animationType="slide"
        transparent
        onRequestClose={handleClose}
      >
        <View style={styles.backdrop}>
          <View
            style={[
              styles.sheet,
              { paddingBottom: Math.max(Math.min(insets.bottom, 48), 12) },
            ]}
          >
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{title || placeholder}</Text>
              <TouchableOpacity
                onPress={handleClose}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel="Cerrar"
              >
                <Ionicons name="close" size={22} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <View style={styles.searchWrap}>
              <Ionicons name="search-outline" size={17} color={COLORS.textTertiary} />
              <TextInput
                style={styles.searchInput}
                value={filtro}
                onChangeText={setFiltro}
                placeholder="Buscar..."
                placeholderTextColor={COLORS.textTertiary}
                autoCorrect={false}
              />
            </View>

            <FlatList
              data={filtradas}
              keyExtractor={(item) => String(item.id)}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <Text style={styles.emptyText}>Sin resultados</Text>
              }
              renderItem={({ item }) => {
                const isSelected = String(item.id) === String(value);
                return (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    style={[styles.option, isSelected && styles.optionSelected]}
                    onPress={() => {
                      onSelect(item.id);
                      handleClose();
                    }}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        isSelected && styles.optionTextSelected,
                      ]}
                    >
                      {item.nombre}
                    </Text>
                    {isSelected && (
                      <Ionicons
                        name="checkmark"
                        size={18}
                        color={COLORS.primaryDark}
                      />
                    )}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: COLORS.white,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  triggerCompact: {
    height: 42,
    paddingHorizontal: 8,
  },
  triggerSoft: {
    backgroundColor: '#FAFAFA',
    borderColor: COLORS.border,
  },
  triggerDisabled: {
    backgroundColor: '#F3F4F6',
    borderColor: COLORS.border,
  },
  triggerError: {
    borderColor: COLORS.primaryDark,
  },
  triggerText: {
    flex: 1,
    fontSize: 13.5,
    color: COLORS.textPrimary,
  },
  triggerTextCompact: {
    fontSize: 12.5,
  },
  placeholderText: {
    color: COLORS.textTertiary,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: '72%',
    paddingTop: 14,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginVertical: 10,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
    paddingVertical: 0,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  optionSelected: {
    backgroundColor: COLORS.accentSoft,
  },
  optionText: {
    fontSize: 14.5,
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  optionTextSelected: {
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  emptyText: {
    textAlign: 'center',
    paddingVertical: 24,
    fontSize: 14,
    color: COLORS.textSecondary,
  },
});
