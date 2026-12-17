import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { WishlistItem } from '../../../types';
import { colors } from '../../../shared/ui/theme';

interface WishlistItemRowProps {
  item: WishlistItem;
  rowNumber: number;
  saving: boolean;
  selectionMode: boolean;
  selected: boolean;
  onLongPress: () => void;
  onPress: () => void;
  onToggleBought: (value: boolean) => void;
  onToggleNeed: (value: boolean) => void;
}

export function WishlistItemRow({
  item,
  rowNumber,
  saving,
  selectionMode,
  selected,
  onLongPress,
  onPress,
  onToggleBought,
  onToggleNeed,
}: WishlistItemRowProps) {
  return (
    <View style={[styles.row, selected && styles.selectedRow]}>
      <Pressable
        accessibilityLabel={
          selectionMode
            ? `${selected ? 'Deselect' : 'Select'} ${item.item_name}`
            : `Long press to select ${item.item_name}`
        }
        accessibilityRole="button"
        accessibilityState={{ selected }}
        onLongPress={onLongPress}
        onPress={onPress}
        style={({ pressed }) => [
          styles.itemDetails,
          pressed && styles.pressedRow,
        ]}
      >
        {selectionMode ? (
          <View
            style={[
              styles.selectionIndicator,
              selected && styles.selectedIndicator,
            ]}
          >
            {selected ? (
              <Ionicons
                color={colors.backgroundPrimary}
                name="checkmark"
                size={14}
              />
            ) : null}
          </View>
        ) : (
          <Text style={styles.index}>#{rowNumber}</Text>
        )}
        <Text
          numberOfLines={2}
          style={[
            styles.item,
            item.is_bought && styles.boughtItem,
          ]}
        >
          {item.item_name}
        </Text>
      </Pressable>
      <View style={styles.chipControls}>
        <Pressable
          accessibilityLabel={`${item.is_need ? 'Remove' : 'Mark'} ${item.item_name} as need`}
          accessibilityRole="button"
          accessibilityState={{ selected: item.is_need, disabled: saving }}
          disabled={saving}
          onPress={() => onToggleNeed(!item.is_need)}
          style={({ pressed }) => [
            styles.chip,
            item.is_need ? styles.needChipActive : styles.chipInactive,
            pressed && styles.chipPressed,
          ]}
        >
          {item.is_need ? (
            <Ionicons color={colors.wishlistNeed} name="checkmark" size={13} />
          ) : null}
          <Text
            style={[
              styles.chipText,
              item.is_need ? styles.needChipTextActive : styles.chipTextInactive,
            ]}
          >
            Need
          </Text>
        </Pressable>
        <Pressable
          accessibilityLabel={`${item.is_bought ? 'Remove' : 'Mark'} ${item.item_name} as bought`}
          accessibilityRole="button"
          accessibilityState={{ selected: item.is_bought, disabled: saving }}
          disabled={saving}
          onPress={() => onToggleBought(!item.is_bought)}
          style={({ pressed }) => [
            styles.chip,
            item.is_bought ? styles.boughtChipActive : styles.chipInactive,
            pressed && styles.chipPressed,
          ]}
        >
          {item.is_bought ? (
            <Ionicons color={colors.wishlistBought} name="checkmark" size={13} />
          ) : null}
          <Text
            style={[
              styles.chipText,
              item.is_bought ? styles.boughtChipTextActive : styles.chipTextInactive,
            ]}
          >
            Bought
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  selectedRow: {
    backgroundColor: colors.brandSurface,
    borderRadius: 10,
  },
  pressedRow: {
    opacity: 0.9,
  },
  selectionIndicator: {
    width: 32,
    height: 25,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 13,
  },
  selectedIndicator: {
    backgroundColor: colors.brand,
    borderColor: colors.brand,
  },
  itemDetails: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  index: {
    width: 32,
    height: 25,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 13,
    color: colors.mutedText,
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 23,
    textAlign: 'center',
  },
  item: {
    flex: 1,
    color: colors.text,
    fontSize: 13,
    fontWeight: '500',
  },
  boughtItem: {
    color: colors.mutedText,
    opacity: 0.72,
    textDecorationLine: 'line-through',
  },
  chipControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chip: {
    minWidth: 64,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: 20,
  },
  chipInactive: {
    backgroundColor: '#F4F2EE',
    borderColor: '#E9E5DF',
  },
  needChipActive: {
    backgroundColor: '#E9F1EC',
    borderColor: '#CFE1D5',
  },
  boughtChipActive: {
    backgroundColor: '#F5E8EB',
    borderColor: '#E5CDD3',
  },
  chipPressed: {
    opacity: 0.75,
  },
  chipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  chipTextInactive: {
    color: '#8A8580',
  },
  needChipTextActive: {
    color: colors.wishlistNeed,
  },
  boughtChipTextActive: {
    color: colors.wishlistBought,
  },
});
