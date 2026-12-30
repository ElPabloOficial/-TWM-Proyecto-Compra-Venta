import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, ScrollView,
  StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import HomeHeader from '../HomeHeader';
import { useStore } from '../../context/StoreContext';
import { COLORS as C } from '../../theme/colors';

// Ignorar respuestas tardías al cambiar de pantalla, cuenta o petición.
export function useActivity(load) {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState({ loading: true, data: null, error: '' });
  useEffect(() => {
    let active = true;
    setState((prev) => ({ ...prev, loading: true, error: '' }));
    load().then((data) => {
      if (active) setState({ loading: false, data, error: '' });
    }).catch((e) => {
      if (active) setState({ loading: false, data: null, error: e.message || 'No pudimos cargar los datos.' });
    });
    return () => { active = false; };
  }, [load, version]);
  return { ...state, reload: () => setVersion((v) => v + 1) };
}

export function ActivityPage({ title, subtitle, onBack, onSearchCatalog, seller = false, children }) {
  const [query, setQuery] = useState('');
  const { unreadNotificationsCount } = useStore();
  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <HomeHeader hideSearch={seller} roundedSearch searchValue={query} onSearchChange={setQuery} unreadCount={unreadNotificationsCount}
        onSearchSubmit={() => onSearchCatalog(query.trim() ? { q: query.trim() } : {})} />
      <View style={[s.row, s.heading]}>
        {!seller && (
          <TouchableOpacity onPress={onBack} accessibilityLabel="Volver" accessibilityRole="button" style={s.back} hitSlop={5}>
            <Ionicons name="arrow-back" size={21} color={C.textPrimary} />
          </TouchableOpacity>
        )}
        <View style={s.flex}>
          {seller && (
            <TouchableOpacity accessibilityRole="button" accessibilityHint="Volver" onPress={onBack} hitSlop={6}>
              <Text style={[s.meta, s.selectedText, { fontWeight: '700' }]}>Panel de vendedor</Text>
            </TouchableOpacity>
          )}
          <Text style={[s.title, title.length > 25 && { fontSize: 18 }]} accessibilityRole="header">{title}</Text>
          {!!subtitle && <Text style={s.meta}>{subtitle}</Text>}
        </View>
      </View>
      {children}
    </KeyboardAvoidingView>
  );
}

export function Action({ label, onPress, primary = false, disabled = false }) {
  return (
    <TouchableOpacity accessibilityRole="button" onPress={onPress} disabled={disabled}
      style={[s.action, primary && s.primary, disabled && s.disabled]}>
      <Text style={[s.link, primary && s.white]}>{label}</Text>
    </TouchableOpacity>
  );
}

export function Filters({ options, value, onChange }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filters}>
      {options.map(([id, label]) => (
        <TouchableOpacity key={id} accessibilityRole="button" accessibilityState={{ selected: id === value }}
          onPress={() => onChange(id)} style={[s.chip, id === value && s.selected]}>
          <Text style={[s.chipLabel, id === value && s.selectedText]}>{label}</Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

export function Stats({ items }) {
  return (
    <View style={s.stats}>
      {items.map(([label, value, rating], index) => (
        <View key={label} style={[s.flex, s.stat, index > 0 && s.split]}>
          <Text style={s.meta}>{label}</Text>
          <View style={s.row}>
            <Text style={s.value} adjustsFontSizeToFit numberOfLines={1}>{value}</Text>
            {rating && <Ionicons name="star" size={17} color={C.primary} />}
          </View>
        </View>
      ))}
    </View>
  );
}

export function ActivityList({ state, items, header, footer, renderItem, empty, emptyAction, listKey }) {
  if (state.loading && !state.data) return <ActivityIndicator style={s.flex} color={C.primary} size="large" />;
  if (state.error) {
    return (
      <View style={[s.notice, s.content]}>
        <Ionicons name="cloud-offline-outline" size={30} color={C.textSecondary} />
        <Text accessibilityRole="alert" style={s.body}>{state.error}</Text>
        <Action onPress={state.reload} label="Reintentar" />
      </View>
    );
  }
  return (
    <FlatList key={listKey} data={items} renderItem={renderItem} keyboardShouldPersistTaps="handled"
      keyExtractor={(item) => (item.tipo || '') + '-' + item.id}
      refreshing={state.loading} onRefresh={state.reload} contentContainerStyle={s.content}
      ListHeaderComponent={header} ListFooterComponent={footer}
      ListEmptyComponent={
        <View style={[s.card, s.notice]}>
          <Ionicons name="file-tray-outline" size={28} color={C.textSecondary} />
          <Text style={s.body}>{empty}</Text>
          {emptyAction}
        </View>
      } />
  );
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F7F7F9' },
  flex: { flex: 1 },
  content: { gap: 12, paddingHorizontal: 16, paddingBottom: 28, paddingTop: 2 },
  heading: { padding: 16, paddingVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stack: { gap: 12 },
  back: { width: 38, height: 38, backgroundColor: C.white, borderRadius: 12, alignItems: 'center',
    justifyContent: 'center', borderWidth: 1, borderColor: C.border },
  title: { fontSize: 21, fontWeight: '700', color: C.textPrimary },
  card: { padding: 14, backgroundColor: C.white, borderRadius: 14, borderWidth: 1, borderColor: C.border, gap: 10 },
  stats: { flexDirection: 'row', alignItems: 'stretch', paddingVertical: 14, backgroundColor: C.white,
    borderRadius: 14, borderWidth: 1, borderColor: C.border },
  stat: { gap: 4, justifyContent: 'space-between', paddingHorizontal: 14 },
  split: { borderLeftWidth: 1, borderLeftColor: C.border },
  value: { fontSize: 22, fontWeight: '700', color: C.textPrimary, fontVariant: ['tabular-nums'] },
  name: { fontSize: 15, lineHeight: 21, fontWeight: '700', color: C.textPrimary },
  body: { fontSize: 14, lineHeight: 21, color: '#374151' },
  meta: { fontSize: 12.5, lineHeight: 18, color: C.textSecondary },
  link: { fontSize: 14, fontWeight: '700', color: C.primaryDark, textAlign: 'center' },
  notice: { alignItems: 'center', paddingVertical: 30, gap: 12 },
  filters: { gap: 7, flexGrow: 1 },
  chip: { backgroundColor: C.white, borderWidth: 1, borderColor: C.border, borderRadius: 20,
    paddingHorizontal: 13, minHeight: 38, justifyContent: 'center', alignItems: 'center', flexGrow: 1 },
  selected: { backgroundColor: '#FFF1F2', borderColor: '#FFF1F2' },
  selectedText: { color: C.primaryDark },
  chipLabel: { color: '#374151', fontSize: 13, fontWeight: '600' },
  action: { minHeight: 44, backgroundColor: C.white, borderRadius: 10, borderColor: C.border,
    borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 9 },
  primary: { backgroundColor: C.primary, borderColor: C.primary },
  white: { color: C.white },
  disabled: { opacity: 0.55 },
});
