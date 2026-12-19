import { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

interface AddPurchaseModalProps {
  visible: boolean;
  lastBoughtPrice?: number;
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
  onClose,
  onSave,
}: AddPurchaseModalProps) {
  const today = new Date();
  const [isGift, setIsGift] = useState(false);
  const [year, setYear] = useState(String(today.getFullYear()));
  const [month, setMonth] = useState(String(today.getMonth() + 1).padStart(2, '0'));
  const [day, setDay] = useState(String(today.getDate()).padStart(2, '0'));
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

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          <View style={styles.heading}>
            <Text style={styles.title}>Add another</Text>
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.close}>
              <Ionicons color="#374151" name="close" size={22} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">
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
              <TextInput
                keyboardType="decimal-pad"
                onChangeText={setPrice}
                placeholder="Price"
                style={styles.input}
                value={price}
              />
            ) : null}
            <Text style={styles.label}>Date</Text>
            <View style={styles.dateRow}>
              <TextInput accessibilityLabel="Year" keyboardType="number-pad" maxLength={4} onChangeText={setYear} style={[styles.input, styles.dateInput]} value={year} />
              <TextInput accessibilityLabel="Month optional" keyboardType="number-pad" maxLength={2} onChangeText={setMonth} placeholder="Month" style={[styles.input, styles.dateInput]} value={month} />
              <TextInput accessibilityLabel="Day optional" editable={Boolean(month)} keyboardType="number-pad" maxLength={2} onChangeText={setDay} placeholder="Day" style={[styles.input, styles.dateInput, !month && styles.disabled]} value={day} />
            </View>
          </ScrollView>
          <Pressable accessibilityRole="button" onPress={save} style={styles.save}>
            <Text style={styles.saveText}>Save</Text>
          </Pressable>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,.45)' },
  sheet: { padding: 16, backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  title: { color: '#374151', fontSize: 20, fontWeight: '700' },
  close: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  segment: { flexDirection: 'row', padding: 3, marginBottom: 12, backgroundColor: '#F2F3F5', borderRadius: 12 },
  segmentOption: { flex: 1, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  segmentSelected: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E5E9' },
  segmentText: { color: '#374151', fontWeight: '600' },
  segmentTextSelected: { color: '#374151' },
  label: { color: '#374151', fontSize: 12, fontWeight: '600', marginBottom: 6 },
  dateRow: { flexDirection: 'row', gap: 8 },
  input: { height: 44, marginBottom: 12, paddingHorizontal: 12, color: '#374151', backgroundColor: '#F2F3F5', borderWidth: 1, borderColor: '#E2E5E9', borderRadius: 10 },
  dateInput: { flex: 1, marginBottom: 16 },
  disabled: { opacity: 0.45 },
  save: { height: 46, alignItems: 'center', justifyContent: 'center', backgroundColor: '#7A2033', borderRadius: 12 },
  saveText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
