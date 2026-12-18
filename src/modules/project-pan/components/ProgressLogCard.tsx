import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ProgressLog } from '../../../types';
import { RemoteImage } from '../../../shared/components/RemoteImage';
import { PhotoViewerModal } from '../../../shared/components/PhotoViewerModal';
import { colors, spacing } from '../../../shared/ui/theme';

interface ProgressLogCardProps {
  log: ProgressLog;
  onEdit?: () => void;
}

export function ProgressLogCard({ log, onEdit }: ProgressLogCardProps) {
  const [viewerVisible, setViewerVisible] = useState(false);
  const logDate = new Date(log.logged_at).toLocaleString(undefined, {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  const hasPhoto = Boolean(log.photo_url?.trim());

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        disabled={!hasPhoto}
        onPress={() => setViewerVisible(true)}
        style={styles.photoPressable}
      >
        <RemoteImage
          iconSize={24}
          style={styles.photo}
          uri={log.photo_url}
        />
      </Pressable>
      <View style={styles.details}>
        <Text style={styles.date}>
          {logDate}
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
      {hasPhoto ? (
        <PhotoViewerModal
          caption={logDate}
          onClose={() => setViewerVisible(false)}
          uri={log.photo_url}
          visible={viewerVisible}
        />
      ) : null}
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
  photoPressable: {
    width: 74,
    height: 88,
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
