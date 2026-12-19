import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, spacing } from '../../../shared/ui/theme';

interface CompletionCelebrationModalProps {
  visible: boolean;
  itemName: string;
  daysToFinish?: number | null;
  isApproximateDays?: boolean;
  onClose: () => void;
}

export function CompletionCelebrationModal({
  visible,
  itemName,
  daysToFinish,
  isApproximateDays = false,
  onClose,
}: CompletionCelebrationModalProps) {
  return (
    <Modal
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      transparent
      visible={visible}
    >
      <View style={styles.overlay}>
        <View accessibilityViewIsModal style={styles.card}>
          <View style={styles.emojiCircle}>
            <Text style={styles.emoji}>🎉</Text>
          </View>
          <Text style={styles.title}>Congratulations!</Text>
          <Text style={styles.product}>{itemName} is finished!</Text>
          <Text style={styles.message}>
            You reached 100% — enjoy this little win!
          </Text>
          {typeof daysToFinish === 'number' && daysToFinish >= 0 ? (
            <View style={styles.daysCard}>
              <Text style={styles.daysLabel}>
                It took you{isApproximateDays ? ' approximately' : ''}{' '}
                <Text style={styles.daysValue}>
                  {daysToFinish} {daysToFinish === 1 ? 'day' : 'days'}
                </Text>{' '}
                to finish this product.
              </Text>
            </View>
          ) : null}
          <Text style={styles.correctionHint}>
            If this was a mistake, you can correct the latest entry in Progress
            history.
          </Text>
          <Pressable
            accessibilityLabel="Continue after celebrating"
            accessibilityRole="button"
            onPress={onClose}
            style={({ pressed }) => [
              styles.button,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.buttonText}>Continue</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    backgroundColor: 'rgba(18, 18, 18, 0.58)',
  },
  card: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    borderWidth: 1,
    borderColor: colors.ratingStar,
    borderRadius: 28,
    backgroundColor: colors.backgroundPrimary,
  },
  emojiCircle: {
    width: 92,
    height: 92,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 46,
    backgroundColor: 'rgba(230, 184, 0, 0.14)',
  },
  emoji: {
    fontSize: 56,
  },
  title: {
    marginTop: spacing.sm,
    color: colors.textPrimary,
    fontSize: 25,
    fontWeight: '800',
    textAlign: 'center',
  },
  product: {
    marginTop: spacing.sm,
    color: colors.brand,
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  message: {
    marginTop: spacing.xs,
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  daysCard: {
    alignItems: 'center',
    marginTop: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.wishlistNeedSurface,
    borderWidth: 1,
    borderColor: colors.progressComplete,
    borderRadius: 14,
  },
  daysValue: {
    color: colors.success,
    fontSize: 14,
    fontWeight: '800',
  },
  daysLabel: {
    color: colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
    textAlign: 'center',
  },
  correctionHint: {
    marginTop: spacing.sm,
    color: colors.mutedText,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
  },
  button: {
    width: '100%',
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    borderRadius: 14,
    backgroundColor: colors.brand,
  },
  buttonPressed: {
    opacity: 0.8,
  },
  buttonText: {
    color: colors.backgroundPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
});
