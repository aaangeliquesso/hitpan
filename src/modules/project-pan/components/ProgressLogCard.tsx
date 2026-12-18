import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ProgressLog } from '../../../types';
import { RemoteImage } from '../../../shared/components/RemoteImage';
import { colors, spacing } from '../../../shared/ui/theme';

interface ProgressLogCardProps {
  log: ProgressLog;
  onEdit?: () => void;
}

export function ProgressLogCard({ log, onEdit }: ProgressLogCardProps) {
  return (
    <View style={styles.card}>
      <RemoteImage
        iconSize={24}
        style={styles.photo}
        uri={log.photo_url}
      />
      <View style={styles.details}>
        <Text style={styles.date}>
          {new Date(log.logged_at).toLocaleString(undefined, {
            month: 'long',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
          })}
        </Text>
        <Text style={styles.percentage}>{log.progress_percentage}% update</Text>
        {log.notes ? (
          <Text numberOfLines={2} style={styles.notes}>
            Note: {log.notes}
          </Text>
        ) : null}
        {onEdit ? (
          <Pressable
            accessibilityLabel="Correct latest progress entry"
            accessibilityRole="button"
            onPress={onEdit}
            style={({ pressed }) => [
              styles.editButton,
              pressed && styles.editButtonPressed,
            ]}
          >
            <Ionicons color={colors.brand} name="create-outline" size={15} />
            <Text style={styles.editButtonText}>Correct progress</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: colors.warmWhite,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 16,
    gap: spacing.md,
  },
  photo: {
    width: 74,
    height: 88,
    backgroundColor: '#F4F2EE',
    borderRadius: 10,
  },
  details: {
    flex: 1,
    gap: spacing.xs,
  },
  percentage: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  date: {
    color: colors.text,
    fontSize: 12,
  },
  notes: {
    color: colors.text,
    fontSize: 14,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    marginTop: spacing.xs,
    paddingVertical: spacing.xs,
  },
  editButtonPressed: {
    opacity: 0.65,
  },
  editButtonText: {
    color: colors.brand,
    fontSize: 12,
    fontWeight: '700',
  },
});
