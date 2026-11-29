import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useForm, useWatch } from 'react-hook-form';
import { colors, spacing } from '../../../shared/ui/theme';
import { clampProgressPercentage, ProgressInput } from './ProgressInput';

interface EditProgressModalProps {
  visible: boolean;
  itemName: string;
  initialProgress: number;
  onClose: () => void;
  onSave: (progressPercentage: number) => Promise<void>;
}

export function EditProgressModal({
  visible,
  itemName,
  initialProgress,
  onClose,
  onSave,
}: EditProgressModalProps) {
  const form = useForm<{ progress: number }>({
    defaultValues: { progress: clampProgressPercentage(initialProgress) },
  });
  const progress = useWatch({ control: form.control, name: 'progress' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      form.reset({ progress: clampProgressPercentage(initialProgress) });
      setError(null);
    }
  }, [form, initialProgress, visible]);

  async function submit() {
    if (saving) return;

    setSaving(true);
    setError(null);
    try {
      await onSave(progress);
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Unable to correct this progress entry.',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      animationType="slide"
      onRequestClose={() => {
        if (!saving) onClose();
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
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.title}>Correct progress</Text>
              <Text numberOfLines={1} style={styles.subtitle}>
                {itemName}
              </Text>
            </View>
            <Pressable
              accessibilityLabel="Close progress correction"
              accessibilityRole="button"
              disabled={saving}
              onPress={onClose}
              style={styles.closeButton}
            >
              <Ionicons color={colors.neutralIcon} name="close" size={20} />
            </Pressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.description}>
              Update the latest percentage. Its photo, notes, and date will be
              kept.
            </Text>
            <View style={styles.progressSection}>
              <View style={styles.progressHeading}>
                <Text style={styles.label}>Correct percentage</Text>
                <Text style={styles.progressValue}>{progress}%</Text>
              </View>
              <ProgressInput
                accessibilityLabel="Correct progress percentage"
                control={form.control}
                disabled={saving}
                name="progress"
              />
            </View>
            {error ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {error}
              </Text>
            ) : null}
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                disabled={saving}
                onPress={onClose}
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
                  <Text style={styles.saveText}>Save correction</Text>
                )}
              </Pressable>
            </View>
          </ScrollView>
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
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    backgroundColor: colors.backgroundPrimary,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  headerText: {
    flex: 1,
    marginRight: spacing.md,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
  },
  subtitle: {
    marginTop: 3,
    color: colors.mutedText,
    fontSize: 13,
  },
  closeButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
    backgroundColor: colors.backgroundSecondary,
  },
  description: {
    marginBottom: spacing.md,
    color: colors.mutedText,
    fontSize: 13,
    lineHeight: 19,
  },
  progressSection: {
    gap: spacing.sm,
  },
  progressHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  progressValue: {
    color: colors.brand,
    fontSize: 16,
    fontWeight: '700',
  },
  error: {
    marginTop: spacing.md,
    color: colors.error,
    fontSize: 13,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  actionButton: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  cancelButton: {
    backgroundColor: colors.backgroundSecondary,
  },
  cancelText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  saveButton: {
    backgroundColor: colors.brand,
  },
  saveText: {
    color: colors.backgroundPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
});
