import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, spacing } from '../../../shared/ui/theme';
import type { ProfileSummaryData } from '../services/profileService';

type IconName = ComponentProps<typeof Ionicons>['name'];

interface ProfileSummaryProps {
  profile: ProfileSummaryData | null;
  onLogout: () => void;
  onDeleteAccount: () => void;
  signingOut: boolean;
  deletingAccount: boolean;
}

function formatMemberSince(value: string | null): string {
  if (!value) {
    return 'Not available';
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Not available'
    : date.toLocaleDateString(undefined, {
        month: 'long',
        year: 'numeric',
        day: 'numeric',
      });
}

function formatRecentActivity(value: string | null): string {
  if (!value) {
    return 'No activity yet';
  }

  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) {
    return 'Not available';
  }

  const elapsedDays = Math.floor(
    (Date.now() - timestamp) / (1000 * 60 * 60 * 24),
  );
  if (elapsedDays < 1) {
    return 'Today';
  }
  if (elapsedDays === 1) {
    return 'Yesterday';
  }
  if (elapsedDays < 7) {
    return `${elapsedDays} days ago`;
  }

  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function Metric({
  icon,
  label,
  value,
  positive = false,
}: {
  icon: IconName;
  label: string;
  value: string | number;
  positive?: boolean;
}) {
  return (
    <View style={styles.metric}>
      <View style={styles.metricTop}>
        <View
          style={[
            styles.metricIcon,
            positive && styles.positiveMetricIcon,
          ]}
        >
          <Ionicons
            color={positive ? colors.progressComplete : colors.brand}
            name={icon}
            size={17}
          />
        </View>
        <Text style={[styles.metricValue, positive && styles.positiveValue]}>
          {value}
        </Text>
      </View>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

export function ProfileSummary({
  profile,
  onLogout,
  onDeleteAccount,
  signingOut,
  deletingAccount,
}: ProfileSummaryProps) {
  const actionInProgress = signingOut || deletingAccount;

  if (!profile) {
    return null;
  }

  return (
    <>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Account Information</Text>
        <View style={styles.identity}>
          <View style={styles.avatar}>
            <Ionicons color={colors.brand} name="person-outline" size={25} />
          </View>
          <View style={styles.identityText}>
            <Text numberOfLines={1} style={styles.displayName}>
              {profile.displayName ?? 'Your account'}
            </Text>
            <Text numberOfLines={2} style={styles.email}>
              {profile.email ?? 'Email unavailable'}
            </Text>
          </View>
        </View>
        <View style={styles.memberSince}>
          <Ionicons
            color={colors.mutedText}
            name="calendar-outline"
            size={17}
          />
          <Text style={styles.memberSinceText}>
            Member since {formatMemberSince(profile.memberSince)}
          </Text>
        </View>
        <View style={styles.privacyNote}>
          <View style={styles.privacyIcon}>
            <Ionicons
              color={colors.brand}
              name="lock-closed-outline"
              size={17}
            />
          </View>
          <Text style={styles.privacyText}>
            Your Project Pan and Wishlist records are stored privately in your
            Supabase account and are available only to you while signed in.
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Journey Snapshot</Text>
        <View style={styles.metrics}>
          <Metric
            icon="cube-outline"
            label="Products Tracked"
            value={profile.productsTracked}
          />
          <Metric
            icon="checkmark-circle-outline"
            label="Finished Products"
            positive
            value={profile.finishedProducts}
          />
          <Metric
            icon="heart-outline"
            label="Wishlist Items"
            value={profile.wishlistItems}
          />
          <Metric
            icon="time-outline"
            label="Most Recent Activity"
            value={formatRecentActivity(profile.mostRecentActivity)}
          />
        </View>
      </View>

      <View style={styles.actionsSection}>
        <Text style={styles.sectionTitle}>Account Actions</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: actionInProgress }}
          disabled={actionInProgress}
          onPress={onLogout}
          style={({ pressed }) => [
            styles.logoutButton,
            pressed && !actionInProgress && styles.logoutButtonPressed,
            actionInProgress && styles.buttonDisabled,
          ]}
        >
          {signingOut ? (
            <ActivityIndicator color={colors.brand} />
          ) : (
            <Ionicons color={colors.brand} name="log-out-outline" size={20} />
          )}
          <Text style={styles.logoutButtonText}>
            {signingOut ? 'Logging out...' : 'Log Out'}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: actionInProgress }}
          disabled={actionInProgress}
          onPress={onDeleteAccount}
          style={({ pressed }) => [
            styles.deleteButton,
            pressed && !actionInProgress && styles.deleteButtonPressed,
            actionInProgress && styles.buttonDisabled,
          ]}
        >
          {deletingAccount ? (
            <ActivityIndicator color={colors.backgroundPrimary} />
          ) : (
            <Ionicons
              color={colors.backgroundPrimary}
              name="trash-outline"
              size={20}
            />
          )}
          <Text style={styles.deleteButtonText}>
            {deletingAccount ? 'Deleting account...' : 'Delete Account'}
          </Text>
        </Pressable>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    backgroundColor: colors.backgroundPrimary,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 18,
    marginBottom: spacing.md,
    gap: spacing.sm,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: spacing.xs,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  avatar: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 26,
    backgroundColor: colors.brandSurface,
  },
  identityText: {
    flex: 1,
    gap: 3,
  },
  displayName: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
  },
  email: {
    color: colors.mutedText,
    fontSize: 13,
    lineHeight: 18,
  },
  memberSince: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  memberSinceText: {
    color: colors.mutedText,
    fontSize: 13,
  },
  privacyNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    marginTop: spacing.xs,
    backgroundColor: colors.brandSurface,
    borderRadius: 12,
  },
  privacyIcon: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: colors.backgroundPrimary,
  },
  privacyText: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  metrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  metric: {
    width: '48%',
    minHeight: 84,
    padding: spacing.sm,
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.warmWhite,
    borderRadius: 12,
  },
  metricTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  metricIcon: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: colors.brandSurface,
  },
  positiveMetricIcon: {
    backgroundColor: colors.wishlistNeedSurface,
  },
  metricValue: {
    color: colors.brand,
    fontSize: 20,
    fontWeight: '700',
    flexShrink: 1,
  },
  positiveValue: {
    color: colors.progressComplete,
  },
  metricLabel: {
    color: colors.mutedText,
    fontSize: 12,
    lineHeight: 17,
    marginLeft: spacing.xs,
  },
  actionsSection: {
    gap: spacing.sm,
  },
  logoutButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.brand,
    borderRadius: 12,
    backgroundColor: 'transparent',
  },
  logoutButtonPressed: {
    backgroundColor: colors.brandSurface,
  },
  deleteButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: 12,
    backgroundColor: colors.brand,
  },
  deleteButtonPressed: {
    opacity: 0.85,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  logoutButtonText: {
    color: colors.brand,
    fontSize: 15,
    fontWeight: '700',
  },
  deleteButtonText: {
    color: colors.backgroundPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
});
