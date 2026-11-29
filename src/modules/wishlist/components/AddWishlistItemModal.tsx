import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing } from '../../../shared/ui/theme';
import { ConfirmationModal } from '../../../shared/components/ConfirmationModal';
import type { CreateWishlistItemInput } from '../services/wishlistService';

const FIELD_WARNING_COLOR = '#B7791F';

interface AddWishlistItemModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (input: CreateWishlistItemInput) => Promise<void>;
}

export function AddWishlistItemModal({
  visible,
  onClose,
  onSave,
}: AddWishlistItemModalProps) {
  const [itemName, setItemName] = useState('');
  const [isBought, setIsBought] = useState(false);
  const [isNeed, setIsNeed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameWarning, setNameWarning] = useState<string | null>(null);
  const [cancelConfirmationVisible, setCancelConfirmationVisible] =
    useState(false);

  useEffect(() => {
    if (visible) {
      setItemName('');
      setIsBought(false);
      setIsNeed(false);
      setError(null);
      setNameWarning(null);
      setCancelConfirmationVisible(false);
    }
  }, [visible]);

  function hasUnsavedChanges() {
    return Boolean(itemName.trim() || isBought || isNeed);
  }

  function cancelForm() {
    if (saving) return;
    if (!hasUnsavedChanges()) {
      onClose();
      return;
    }

    setCancelConfirmationVisible(true);
  }

  function discardForm() {
    setCancelConfirmationVisible(false);
    onClose();
  }

  async function submit() {
    const name = itemName.trim();
    if (!name) {
      setNameWarning('Add an item name to continue.');
      return;
    }
    if (saving) return;

    setSaving(true);
    setError(null);
    try {
      await onSave({ item_name: name, is_bought: isBought, is_need: isNeed });
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Unable to add this wishlist item.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      animationType="slide"
      onRequestClose={() => {
        if (cancelConfirmationVisible) {
          setCancelConfirmationVisible(false);
          return;
        }
        cancelForm();
      }}
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.overlay}
      >
        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.header}>
              <View>
                <Text style={styles.title}>Add wishlist item</Text>
                <Text style={styles.subtitle}>Save something for later.</Text>
              </View>
              <Pressable
                accessibilityLabel="Close add wishlist item form"
                accessibilityRole="button"
                disabled={saving}
                onPress={cancelForm}
                style={styles.closeButton}
              >
                <Ionicons color={colors.neutralIcon} name="close" size={22} />
              </Pressable>
            </View>

            <Text style={styles.label}>
              Item name <Text style={styles.requiredMark}>*</Text>
            </Text>
            <TextInput
              editable={!saving}
              maxLength={50}
              onChangeText={(value) => {
                setItemName(value);
                if (value.trim()) {
                  setNameWarning(null);
                }
                setError(null);
              }}
              onSubmitEditing={() => void submit()}
              placeholder="What would you like?"
              placeholderTextColor={colors.mutedText}
              returnKeyType="done"
              style={[
                styles.input,
                nameWarning && styles.inputWarning,
                nameWarning && styles.inputWithWarning,
              ]}
              value={itemName}
            />
            {nameWarning ? (
              <View style={styles.nameWarning}>
                <Ionicons
                  color={FIELD_WARNING_COLOR}
                  name="information-circle-outline"
                  size={15}
                />
                <Text accessibilityRole="alert" style={styles.warningText}>
                  {nameWarning}
                </Text>
              </View>
            ) : null}

            <View style={styles.toggleRow}>
              <View
                style={[
                  styles.toggleItem,
                  isBought && styles.boughtToggleActive,
                ]}
              >
                <View style={styles.toggleText}>
                  <Text style={styles.toggleTitle}>Bought</Text>
                  <Text style={styles.toggleHint}>
                    {isBought ? '✓ Bought' : '× Not bought'}
                  </Text>
                </View>
                <Switch
                  accessibilityLabel="Mark item as bought"
                  disabled={saving}
                  onValueChange={setIsBought}
                  thumbColor={colors.switchThumb}
                  trackColor={{
                    false: colors.switchInactive,
                    true: colors.wishlistBought,
                  }}
                  value={isBought}
                />
              </View>
              <View
                style={[styles.toggleItem, isNeed && styles.needToggleActive]}
              >
                <View style={styles.toggleText}>
                  <Text style={styles.toggleTitle}>Need</Text>
                  <Text style={styles.toggleHint}>
                    {isNeed ? '✓ Need' : '× Not a need'}
                  </Text>
                </View>
                <Switch
                  accessibilityLabel="Mark item as a need"
                  disabled={saving}
                  onValueChange={setIsNeed}
                  thumbColor={colors.switchThumb}
                  trackColor={{
                    false: colors.switchInactive,
                    true: colors.wishlistNeed,
                  }}
                  value={isNeed}
                />
              </View>
            </View>

            {error ? (
              <View style={styles.errorContainer}>
                <Text accessibilityRole="alert" style={styles.error}>
                  {error}
                </Text>
              </View>
            ) : null}
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={cancelForm}
                style={[styles.actionButton, styles.cancelButton]}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={() => void submit()}
                style={[styles.actionButton, styles.saveButton]}
              >
                {saving ? (
                  <ActivityIndicator color={colors.backgroundPrimary} />
                ) : (
                  <Text style={styles.saveText}>Add item</Text>
                )}
              </Pressable>
            </View>
          </ScrollView>
          <ConfirmationModal
            cancelText="Keep Editing"
            confirmText="Discard"
            loading={saving}
            message="Your unsaved entries will be lost."
            onCancel={() => setCancelConfirmationVisible(false)}
            onConfirm={discardForm}
            title="Discard changes?"
            variant="destructive"
            visible={cancelConfirmationVisible}
          />
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(18, 18, 18, 0.45)',
  },
  sheet: {
    maxHeight: '90%',
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: colors.backgroundPrimary,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
  },
  subtitle: {
    marginTop: 3,
    color: colors.mutedText,
    fontSize: 12,
  },
  closeButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
    backgroundColor: colors.backgroundSecondary,
  },
  label: {
    marginBottom: spacing.xs,
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  requiredMark: {
    color: colors.error,
    fontWeight: '700',
  },
  input: {
    minHeight: 46,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 11,
    color: colors.textPrimary,
    backgroundColor: colors.backgroundPrimary,
    fontSize: 14,
  },
  inputWarning: {
    borderColor: '#D6A94B',
  },
  inputWithWarning: {
    marginBottom: spacing.xs,
  },
  nameWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  warningText: {
    color: FIELD_WARNING_COLOR,
    fontSize: 12,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  toggleItem: {
    flex: 1,
    minWidth: 0,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.backgroundPrimary,
  },
  boughtToggleActive: {
    backgroundColor: colors.wishlistBoughtSurface,
    borderColor: colors.wishlistBought,
  },
  needToggleActive: {
    backgroundColor: colors.wishlistNeedSurface,
    borderColor: colors.wishlistNeed,
  },
  toggleText: {
    flexShrink: 1,
    gap: 2,
  },
  toggleTitle: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  toggleHint: {
    color: colors.mutedText,
    fontSize: 12,
  },
  error: {
    color: colors.error,
    fontSize: 12,
  },
  errorContainer: {
    marginTop: spacing.sm,
    padding: spacing.sm,
    backgroundColor: colors.errorSurface,
    borderRadius: 10,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  actionButton: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
  },
  saveButton: {
    flex: 1,
    backgroundColor: colors.brand,
  },
  cancelButton: {
    width: 84,
    backgroundColor: colors.neutralSurface,
  },
  cancelText: {
    color: colors.neutralIcon,
    fontSize: 13,
    fontWeight: '600',
  },
  saveText: {
    color: colors.backgroundPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
});
