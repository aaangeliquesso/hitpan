import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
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
        <Text numberOfLines={2} style={styles.item}>
          {item.item_name}
        </Text>
      </Pressable>
      {!selectionMode ? (
        <View style={styles.toggleControls}>
          <View style={styles.toggleGroup}>
            <Text
              style={[
                styles.toggleLabel,
                item.is_bought && styles.boughtLabelActive,
              ]}
            >
              Bought
            </Text>
            <Switch
              accessibilityLabel={`Mark ${item.item_name} as bought`}
              disabled={saving}
              onValueChange={onToggleBought}
              trackColor={{
                false: colors.switchInactive,
                true: colors.wishlistBought,
              }}
              thumbColor={colors.switchThumb}
              value={item.is_bought}
              style={styles.switch}
            />
          </View>
          <View style={styles.toggleGroup}>
            <Text
              style={[
                styles.toggleLabel,
                item.is_need && styles.needLabelActive,
              ]}
            >
              Need
            </Text>
            <Switch
              accessibilityLabel={`Mark ${item.item_name} as a need`}
              disabled={saving}
              onValueChange={onToggleNeed}
              trackColor={{
                false: colors.switchInactive,
                true: colors.wishlistNeed,
              }}
              thumbColor={colors.switchThumb}
              value={item.is_need}
              style={styles.switch}
            />
          </View>
        </View>
      ) : null}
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
  },
  pressedRow: {
    opacity: 0.82,
  },
  selectionIndicator: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 11,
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
  toggleControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toggleGroup: {
    width: 56,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  toggleLabel: {
    marginBottom: 1,
    color: colors.mutedText,
    fontSize: 9,
    fontWeight: '600',
  },
  boughtLabelActive: {
    color: colors.wishlistBought,
  },
  needLabelActive: {
    color: colors.wishlistNeed,
  },
  switch: {
    transform: [{ scaleX: 0.68 }, { scaleY: 0.68 }],
  },
});
