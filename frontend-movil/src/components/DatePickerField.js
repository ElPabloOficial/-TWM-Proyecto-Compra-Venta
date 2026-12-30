import React, { useMemo, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ddmmaaaaAISO } from '../services/validaciones';
import { COLORS } from '../theme/colors';

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];
const DIAS_SEMANA = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

const dos = (n) => String(n).padStart(2, '0');
const aISO = (y, m, d) => `${y}-${dos(m + 1)}-${dos(d)}`;
const isoADDMMAAAA = (iso) => {
  const m = String(iso ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
};

const parsearISO = (iso) => {
  const m = String(iso ?? '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return { y: Number(m[1]), m: Number(m[2]) - 1, d: Number(m[3]) };
};

export default function DatePickerField({
  value = '', // formato dd/mm/aaaa
  onChange,
  placeholder = 'dd/mm/aaaa',
  title = 'Seleccionar fecha',
  minDate, // YYYY-MM-DD opcional
  maxDate, // YYYY-MM-DD opcional
  allowClear = true,
  hasError = false,
  disabled = false,
  compact = false,
  style,
}) {
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(false);
  const [mostrarAnios, setMostrarAnios] = useState(false);

  const hoy = useMemo(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth(), d: d.getDate() };
  }, []);
  const hoyIso = aISO(hoy.y, hoy.m, hoy.d);

  const [vistaAnio, setVistaAnio] = useState(hoy.y);
  const [vistaMes, setVistaMes] = useState(hoy.m);

  const isoSeleccionado = useMemo(() => ddmmaaaaAISO(value), [value]);

  const abrir = () => {
    if (disabled) return;
    const base = parsearISO(isoSeleccionado) || parsearISO(maxDate && maxDate < hoyIso ? maxDate : minDate && minDate > hoyIso ? minDate : hoyIso) || hoy;
    setVistaAnio(base.y);
    setVistaMes(base.m);
    setMostrarAnios(false);
    setVisible(true);
  };

  const cambiarMes = (delta) => {
    let m = vistaMes + delta;
    let y = vistaAnio;
    if (m < 0) {
      m = 11;
      y -= 1;
    } else if (m > 11) {
      m = 0;
      y += 1;
    }
    setVistaMes(m);
    setVistaAnio(y);
  };

  const celdas = useMemo(() => {
    const primerDia = new Date(vistaAnio, vistaMes, 1).getDay(); // 0=Dom..6=Sáb
    const offset = (primerDia + 6) % 7; // 0=Lun..6=Dom
    const totalDias = new Date(vistaAnio, vistaMes + 1, 0).getDate();
    const arr = [];
    for (let i = 0; i < offset; i += 1) arr.push(null);
    for (let d = 1; d <= totalDias; d += 1) arr.push(d);
    while (arr.length % 7 !== 0) arr.push(null);
    return arr;
  }, [vistaAnio, vistaMes]);

  const aniosDisponibles = useMemo(() => {
    const minY = parsearISO(minDate)?.y ?? 1940;
    const maxY = parsearISO(maxDate)?.y ?? hoy.y + 5;
    const lista = [];
    for (let y = maxY; y >= minY; y -= 1) lista.push(y);
    return lista;
  }, [minDate, maxDate, hoy.y]);

  const estaDeshabilitado = (iso) => {
    if (minDate && iso < minDate) return true;
    if (maxDate && iso > maxDate) return true;
    return false;
  };

  const seleccionarDia = (dia) => {
    const iso = aISO(vistaAnio, vistaMes, dia);
    if (estaDeshabilitado(iso)) return;
    onChange?.(isoADDMMAAAA(iso));
    setVisible(false);
  };

  const seleccionarHoy = () => {
    if (estaDeshabilitado(hoyIso)) return;
    onChange?.(isoADDMMAAAA(hoyIso));
    setVisible(false);
  };

  return (
    <>
      <TouchableOpacity
        activeOpacity={0.75}
        style={[
          styles.trigger,
          compact && styles.triggerCompact,
          hasError && styles.triggerError,
          disabled && styles.triggerDisabled,
          style,
        ]}
        onPress={abrir}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={title}
      >
        <Text
          style={[
            styles.triggerText,
            compact && styles.triggerTextCompact,
            !value && styles.placeholderText,
          ]}
          numberOfLines={1}
        >
          {value || placeholder}
        </Text>
        <Ionicons
          name="calendar-outline"
          size={compact ? 16 : 18}
          color={COLORS.textSecondary}
        />
      </TouchableOpacity>

      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={() => setVisible(false)}
      >
        <View style={styles.backdrop}>
          <View
            style={[
              styles.card,
              { marginBottom: Math.max(Math.min(insets.bottom, 48), 12) },
            ]}
          >
            <View style={styles.header}>
              <Text style={styles.title}>{title}</Text>
              <TouchableOpacity
                onPress={() => setVisible(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Cerrar calendario"
              >
                <Ionicons name="close" size={22} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.navRow}>
              <TouchableOpacity
                style={styles.navBtn}
                onPress={() => cambiarMes(-1)}
                accessibilityLabel="Mes anterior"
              >
                <Ionicons name="chevron-back" size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.monthYearBtn}
                onPress={() => setMostrarAnios((v) => !v)}
                accessibilityRole="button"
              >
                <Text style={styles.monthYearText}>
                  {MESES[vistaMes]} {vistaAnio}
                </Text>
                <Ionicons
                  name={mostrarAnios ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={COLORS.primaryDark}
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.navBtn}
                onPress={() => cambiarMes(1)}
                accessibilityLabel="Mes siguiente"
              >
                <Ionicons name="chevron-forward" size={20} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            {mostrarAnios ? (
              <ScrollView style={styles.yearsList} showsVerticalScrollIndicator={false}>
                <View style={styles.yearsGrid}>
                  {aniosDisponibles.map((y) => {
                    const activo = y === vistaAnio;
                    return (
                      <TouchableOpacity
                        key={y}
                        style={[styles.yearPill, activo && styles.yearPillActive]}
                        onPress={() => {
                          setVistaAnio(y);
                          setMostrarAnios(false);
                        }}
                      >
                        <Text style={[styles.yearText, activo && styles.yearTextActive]}>
                          {y}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            ) : (
              <>
                <View style={styles.weekRow}>
                  {DIAS_SEMANA.map((d) => (
                    <Text key={d} style={styles.weekDay}>
                      {d}
                    </Text>
                  ))}
                </View>

                <View style={styles.daysGrid}>
                  {celdas.map((dia, idx) => {
                    if (!dia) return <View key={`empty-${idx}`} style={styles.dayCell} />;
                    const iso = aISO(vistaAnio, vistaMes, dia);
                    const deshab = estaDeshabilitado(iso);
                    const sel = isoSeleccionado === iso;
                    const esHoy = hoyIso === iso;
                    return (
                      <TouchableOpacity
                        key={iso}
                        style={styles.dayCell}
                        onPress={() => seleccionarDia(dia)}
                        disabled={deshab}
                        activeOpacity={0.7}
                      >
                        <View
                          style={[
                            styles.dayInner,
                            esHoy && !sel && styles.dayToday,
                            sel && styles.daySelected,
                          ]}
                        >
                          <Text
                            style={[
                              styles.dayText,
                              deshab && styles.dayTextDisabled,
                              esHoy && !sel && styles.dayTextToday,
                              sel && styles.dayTextSelected,
                            ]}
                          >
                            {dia}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            <View style={styles.footer}>
              {allowClear && value ? (
                <TouchableOpacity
                  style={styles.textBtn}
                  onPress={() => {
                    onChange?.('');
                    setVisible(false);
                  }}
                >
                  <Text style={styles.clearText}>Limpiar</Text>
                </TouchableOpacity>
              ) : (
                <View />
              )}

              <View style={styles.footerRight}>
                {!estaDeshabilitado(hoyIso) && (
                  <TouchableOpacity style={styles.textBtn} onPress={seleccionarHoy}>
                    <Text style={styles.todayText}>Hoy</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={styles.closeBtn}
                  onPress={() => setVisible(false)}
                >
                  <Text style={styles.closeBtnText}>Cerrar</Text>
                </TouchableOpacity>
              </View>
            </View>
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
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  triggerCompact: {
    height: 42,
    paddingHorizontal: 10,
  },
  triggerError: {
    borderColor: COLORS.primaryDark,
  },
  triggerDisabled: {
    opacity: 0.55,
  },
  triggerText: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  triggerTextCompact: {
    fontSize: 13,
  },
  placeholderText: {
    color: COLORS.textTertiary,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 16,
    width: '100%',
    maxWidth: 360,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  navBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthYearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.accentSoft,
  },
  monthYearText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  weekDay: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    paddingVertical: 4,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.2857%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
  },
  dayInner: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayToday: {
    borderWidth: 1.5,
    borderColor: COLORS.primary,
  },
  daySelected: {
    backgroundColor: COLORS.primary,
  },
  dayText: {
    fontSize: 13.5,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
  dayTextToday: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  dayTextSelected: {
    color: COLORS.white,
    fontWeight: '700',
  },
  dayTextDisabled: {
    color: '#D1D5DB',
  },
  yearsList: {
    maxHeight: 240,
    marginVertical: 4,
  },
  yearsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    paddingVertical: 6,
  },
  yearPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    minWidth: 70,
    alignItems: 'center',
  },
  yearPillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  yearText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  yearTextActive: {
    color: COLORS.white,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  textBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  clearText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  todayText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  closeBtn: {
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  closeBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
});
