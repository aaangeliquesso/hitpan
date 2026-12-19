import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatPartialDate } from '../../../shared/utils/partialDate';

interface AddPurchaseModalProps {
  visible: boolean;
  lastBoughtPrice?: number;
  productName: string;
  nextEntryNumber: number;
  onClose: () => void;
  onSave: (purchase: {
    isGift: boolean;
    price: number | null;
    date: { year: number; month?: number; day?: number };
  }) => void;
}

export function AddPurchaseModal({
  visible,
  lastBoughtPrice,
  productName,
  nextEntryNumber,
  onClose,
  onSave,
}: AddPurchaseModalProps) {
  const today = new Date();
  const insets = useSafeAreaInsets();
  const [isGift, setIsGift] = useState(false);
  const [year, setYear] = useState(String(today.getFullYear()));
  const [month, setMonth] = useState(String(today.getMonth() + 1).padStart(2, '0'));
  const [day, setDay] = useState(String(today.getDate()).padStart(2, '0'));
  const [datePicker, setDatePicker] = useState<'month' | 'day' | null>(null);
  const [dateEntryVisible, setDateEntryVisible] = useState(false);
  const [price, setPrice] = useState(
    lastBoughtPrice !== undefined ? String(lastBoughtPrice) : '',
  );
  useEffect(() => {
    if (!visible) return;
    const current = new Date();
    setIsGift(false);
    setYear(String(current.getFullYear()));
    setMonth(String(current.getMonth() + 1).padStart(2, '0'));
    setDay(String(current.getDate()).padStart(2, '0'));
    setDateEntryVisible(false);
    setDatePicker(null);
    setPrice(lastBoughtPrice !== undefined ? String(lastBoughtPrice) : '');
  }, [lastBoughtPrice, visible]);

  function save() {
    const parsedYear = Number(year);
    const parsedMonth = month ? Number(month) : undefined;
    const parsedDay = day ? Number(day) : undefined;
    if (!/^\d{4}$/.test(year) || parsedYear < 1) return;
    onSave({
      isGift,
      price: isGift ? null : Number(price) >= 0 ? Number(price) : null,
      date: {
        year: parsedYear,
        ...(parsedMonth ? { month: parsedMonth } : {}),
        ...(parsedMonth && parsedDay ? { day: parsedDay } : {}),
      },
    });
  }

  const monthNames = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];

  function daysInMonth() {
    const numericYear = Number(year);
    const numericMonth = Number(month);
    if (!numericMonth) return 31;
    return new Date(numericYear || today.getFullYear(), numericMonth, 0).getDate();
  }

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.overlay}
      >
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          <View style={styles.heading}>
            <View style={styles.headingText}>
              <Text style={styles.title}>Add another</Text>
              <Text numberOfLines={1} style={styles.subtitle}>
                {productName} · #{nextEntryNumber}
              </Text>
            </View>
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.close}>
              <Ionicons color="#374151" name="close" size={22} />
            </Pressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.formContent}
            showsVerticalScrollIndicator={false}
            style={styles.formScroll}
          >
            <View style={styles.segment}>
              {([false, true] as const).map((gift) => (
                <Pressable
                  key={String(gift)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isGift === gift }}
                  onPress={() => {
                    setIsGift(gift);
                    if (gift) setPrice('');
                    else setPrice(lastBoughtPrice !== undefined ? String(lastBoughtPrice) : '');
                  }}
                  style={[styles.segmentOption, isGift === gift && styles.segmentSelected]}
                >
                  <Text style={[styles.segmentText, isGift === gift && styles.segmentTextSelected]}>
                    {gift ? 'Gift' : 'Bought'}
                  </Text>
                </Pressable>
              ))}
            </View>
            {!isGift ? (
              <View style={styles.boughtRow}>
                <View style={[styles.field, styles.boughtColumn]}>
                  <Text style={styles.fieldLabel}>
                    Price (₱)<Text style={styles.requiredMark}>*</Text>
                  </Text>
                  <View style={styles.currencyInput}>
                    <TextInput
                      keyboardType="decimal-pad"
                      onChangeText={setPrice}
                      placeholder="0.00"
                      placeholderTextColor="#9CA3AF"
                      style={styles.currencyTextInput}
                      value={price}
                    />
                  </View>
                </View>
                <View style={[styles.field, styles.boughtColumn]}>
                  <Text style={styles.fieldLabel}>Purchase date</Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setDateEntryVisible(true)}
                    style={styles.dateSelector}
                  >
                    <Text numberOfLines={1} style={styles.dateSelectorText}>
                      {formatPartialDate(
                        year,
                        month ? Number(month) : undefined,
                        day ? Number(day) : undefined,
                      )}
                    </Text>
                    <Ionicons color="#374151" name="create-outline" size={18} />
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Gift date</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setDateEntryVisible(true)}
                  style={styles.dateSelector}
                >
                  <Text numberOfLines={1} style={styles.dateSelectorText}>
                    {formatPartialDate(
                      year,
                      month ? Number(month) : undefined,
                      day ? Number(day) : undefined,
                    )}
                  </Text>
                  <Ionicons color="#374151" name="create-outline" size={18} />
                </Pressable>
              </View>
            )}
            <Pressable accessibilityRole="button" onPress={save} style={styles.save}>
              <Text style={styles.saveText}>Save</Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
      <Modal
        animationType="slide"
        onRequestClose={() => setDateEntryVisible(false)}
        transparent
        visible={dateEntryVisible}
      >
        <View style={styles.dateEntryOverlay}>
          <SafeAreaView
            edges={[]}
            style={[
              styles.dateEntrySheet,
              { paddingBottom: Math.max(insets.bottom, 16) },
            ]}
          >
            <View style={styles.dateEntryHeader}>
              <View>
                <Text style={styles.dateEntryTitle}>
                  {isGift ? 'Gift date' : 'Purchase date'}
                </Text>
                <Text style={styles.dateEntrySubtitle}>
                  {formatPartialDate(
                    year,
                    month ? Number(month) : undefined,
                    day ? Number(day) : undefined,
                  )}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => setDateEntryVisible(false)}
                style={styles.close}
              >
                <Ionicons color="#374151" name="close" size={22} />
              </Pressable>
            </View>
            <View style={styles.dateEntryCard}>
              <View style={styles.dateEntryActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    const current = new Date();
                    setYear(String(current.getFullYear()));
                    setMonth(String(current.getMonth() + 1).padStart(2, '0'));
                    setDay(String(current.getDate()).padStart(2, '0'));
                  }}
                  style={styles.todayButton}
                >
                  <Text style={styles.todayText}>Today</Text>
                </Pressable>
              </View>
              <View style={styles.dateRow}>
                <View style={[styles.dateField, styles.yearField]}>
                  <Text style={styles.fieldLabel}>Year</Text>
                  <TextInput
                    accessibilityLabel="Year"
                    keyboardType="number-pad"
                    maxLength={4}
                    onChangeText={(value) =>
                      setYear(value.replace(/\D/g, '').slice(0, 4))
                    }
                    style={styles.dateInput}
                    value={year}
                  />
                </View>
                <View style={styles.dateField}>
                  <Text style={styles.fieldLabel}>Month (optional)</Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setDatePicker('month')}
                    style={styles.dateSelect}
                  >
                    <Text numberOfLines={1} style={styles.dateSelectText}>
                      {month ? monthNames[Number(month) - 1] : '—'}
                    </Text>
                    <Ionicons color="#374151" name="chevron-down" size={16} />
                  </Pressable>
                </View>
                <View style={styles.dateField}>
                  <Text style={styles.fieldLabel}>Day (optional)</Text>
                  <Pressable
                    accessibilityRole="button"
                    disabled={!month}
                    onPress={() => setDatePicker('day')}
                    style={[styles.dateSelect, !month && styles.disabled]}
                  >
                    <Text style={styles.dateSelectText}>{day || '—'}</Text>
                    <Ionicons color="#374151" name="chevron-down" size={16} />
                  </Pressable>
                </View>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              disabled={!/^\d{4}$/.test(year)}
              onPress={() => setDateEntryVisible(false)}
              style={[styles.confirmDate, !/^\d{4}$/.test(year) && styles.disabled]}
            >
              <Text style={styles.confirmDateText}>Confirm date</Text>
            </Pressable>
          </SafeAreaView>
        </View>
      </Modal>
      <Modal
        animationType="slide"
        onRequestClose={() => setDatePicker(null)}
        transparent
        visible={datePicker !== null}
      >
        <Pressable onPress={() => setDatePicker(null)} style={styles.pickerOverlay}>
          <Pressable
            style={[
              styles.pickerSheet,
              { paddingBottom: Math.max(insets.bottom, 16) },
            ]}
          >
            <Text style={styles.pickerTitle}>
              {datePicker === 'month' ? 'Select month' : 'Select day'}
            </Text>
            <ScrollView style={styles.pickerList}>
              {datePicker === 'month' ? (
                <>
                  <Pressable
                    onPress={() => {
                      setMonth('');
                      setDay('');
                      setDatePicker(null);
                    }}
                    style={styles.pickerOption}
                  >
                    <Text style={styles.pickerOptionText}>—</Text>
                  </Pressable>
                  {monthNames.map((name, index) => (
                    <Pressable
                      key={name}
                      onPress={() => {
                        setMonth(String(index + 1).padStart(2, '0'));
                        setDay((current) =>
                          current && Number(current) <=
                            new Date(
                              Number(year) || today.getFullYear(),
                              index + 1,
                              0,
                            ).getDate()
                            ? current
                            : '',
                        );
                        setDatePicker(null);
                      }}
                      style={styles.pickerOption}
                    >
                      <Text style={styles.pickerOptionText}>{name}</Text>
                    </Pressable>
                  ))}
                </>
              ) : (
                <>
                  <Pressable
                    onPress={() => {
                      setDay('');
                      setDatePicker(null);
                    }}
                    style={styles.pickerOption}
                  >
                    <Text style={styles.pickerOptionText}>—</Text>
                  </Pressable>
                  {Array.from({ length: daysInMonth() }, (_, index) => index + 1).map(
                    (value) => (
                      <Pressable
                        key={value}
                        onPress={() => {
                          setDay(String(value).padStart(2, '0'));
                          setDatePicker(null);
                        }}
                        style={styles.pickerOption}
                      >
                        <Text style={styles.pickerOptionText}>{value}</Text>
                      </Pressable>
                    ),
                  )}
                </>
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,.45)' },
  formScroll: { flexShrink: 1 },
  formContent: { flexGrow: 0 },
  sheet: {
    maxHeight: '90%',
    width: '100%',
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  headingText: { flex: 1, minWidth: 0, marginRight: 8 },
  title: { color: '#374151', fontSize: 20, fontWeight: '700' },
  subtitle: { color: '#6B7280', fontSize: 12, marginTop: 3 },
  close: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 19 },
  segment: { flexDirection: 'row', padding: 3, marginBottom: 12, backgroundColor: '#F2F3F5', borderRadius: 12 },
  segmentOption: { flex: 1, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  segmentSelected: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E5E9',
    shadowColor: '#111827',
    shadowOpacity: 0.08,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  segmentText: { color: '#374151', fontWeight: '600' },
  segmentTextSelected: { color: '#374151' },
  field: { marginBottom: 12 },
  boughtRow: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  boughtColumn: { flex: 1, flexBasis: 0, minWidth: 0 },
  fieldLabel: { color: '#374151', fontSize: 11, fontWeight: '600', marginBottom: 5 },
  requiredMark: { color: '#E53935' },
  currencyInput: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F2F3F5',
    borderWidth: 1,
    borderColor: '#E2E5E9',
    borderRadius: 10,
  },
  currencyTextInput: { flex: 1, height: 44, color: '#374151', paddingHorizontal: 12, fontSize: 14 },
  label: { color: '#374151', fontSize: 12, fontWeight: '600', marginBottom: 6 },
  dateSelector: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    paddingHorizontal: 10,
    backgroundColor: '#F2F3F5',
    borderWidth: 1,
    borderColor: '#E2E5E9',
    borderRadius: 10,
  },
  dateSelectorText: { flexShrink: 1, color: '#374151', fontSize: 12 },
  dateRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  dateField: { flex: 1, minWidth: 0 },
  yearField: { flex: 0.75 },
  dateInput: { height: 44, paddingHorizontal: 10, color: '#374151', backgroundColor: '#F2F3F5', borderWidth: 1, borderColor: '#E2E5E9', borderRadius: 10, fontSize: 13 },
  dateSelect: { height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 3, paddingHorizontal: 8, backgroundColor: '#F2F3F5', borderWidth: 1, borderColor: '#E2E5E9', borderRadius: 10 },
  dateSelectText: { flexShrink: 1, color: '#374151', fontSize: 12 },
  disabled: { opacity: 0.45 },
  save: { height: 46, marginTop: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#7A2033', borderRadius: 12 },
  saveText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  dateEntryOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,.45)' },
  dateEntrySheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    marginBottom: 0,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 0,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  dateEntryHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  dateEntryTitle: { color: '#374151', fontSize: 19, fontWeight: '700' },
  dateEntrySubtitle: { color: '#6B7280', fontSize: 13, marginTop: 3 },
  dateEntryCard: { padding: 12, marginBottom: 12, backgroundColor: '#F2F3F5', borderWidth: 1, borderColor: '#E2E5E9', borderRadius: 16 },
  dateEntryActions: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 8 },
  todayButton: { paddingHorizontal: 10, paddingVertical: 5, backgroundColor: '#E5E7EB', borderRadius: 11 },
  todayText: { color: '#374151', fontSize: 11, fontWeight: '700' },
  confirmDate: { height: 46, alignItems: 'center', justifyContent: 'center', marginBottom: 8, backgroundColor: '#374151', borderRadius: 12 },
  confirmDateText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  pickerOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,.45)' },
  pickerSheet: { width: '100%', maxHeight: '70%', padding: 16, paddingBottom: 16, backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  pickerTitle: { color: '#374151', fontSize: 18, fontWeight: '700', marginBottom: 8 },
  pickerList: { flexGrow: 0 },
  pickerOption: { paddingVertical: 12, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#E2E5E9' },
  pickerOptionText: { color: '#374151', fontSize: 15 },
});
