import { Ionicons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors, spacing } from '../../../shared/ui/theme';
import type { ProfileSummaryData } from '../services/profileService';
import { updateProfile } from '../services/profileService';

interface ProfileSummaryProps {
  profile: ProfileSummaryData | null;
  onLogout: () => void;
  onDeleteAccount: () => void;
  onChangePassword: () => void;
  onWrapped: () => void;
  onProfileUpdated: () => void;
  signingOut: boolean;
  deletingAccount: boolean;
}

type ReminderKey =
  | 'projectPanReminder'
  | 'wishlistReminder'
  | 'wrappedReminder';

const NOTIFICATION_PREFERENCES_KEY = 'hitpan_notification_preferences';
const DISPLAY_NAME_MAX_LENGTH = 30;
const BIO_MAX_LENGTH = 150;

function formatJoinedSince(value: string | null): string {
  if (!value) return 'Joined since';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Joined since'
    : `Joined since ${date.toLocaleDateString(undefined, {
        month: 'long',
        year: 'numeric',
      })}`;
}

export function ProfileSummary({
  profile,
  onLogout,
  onDeleteAccount,
  onChangePassword,
  onWrapped,
  onProfileUpdated,
  signingOut,
  deletingAccount,
}: ProfileSummaryProps) {
  const [reminders, setReminders] = useState<Record<ReminderKey, boolean>>({
    projectPanReminder: false,
    wishlistReminder: false,
    wrappedReminder: false,
  });
  const [editVisible, setEditVisible] = useState(false);
  const [displayNameDraft, setDisplayNameDraft] = useState('');
  const [bioDraft, setBioDraft] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    void SecureStore.getItemAsync(NOTIFICATION_PREFERENCES_KEY).then((value) => {
      if (!value) return;
      try {
        const parsed = JSON.parse(value) as Partial<Record<ReminderKey, boolean>>;
        setReminders((current) => ({
          projectPanReminder:
            parsed.projectPanReminder ?? current.projectPanReminder,
          wishlistReminder: parsed.wishlistReminder ?? current.wishlistReminder,
          wrappedReminder: parsed.wrappedReminder ?? current.wrappedReminder,
        }));
      } catch {}
    });
  }, []);

  if (!profile) return null;

  const setReminder = (key: ReminderKey, value: boolean) => {
    setReminders((current) => {
      const next = { ...current, [key]: value };
      void SecureStore.setItemAsync(
        NOTIFICATION_PREFERENCES_KEY,
        JSON.stringify(next),
      );
      return next;
    });
  };

  const openEditor = () => {
    setDisplayNameDraft(profile.displayName ?? '');
    setBioDraft(profile.bio ?? '');
    setEditVisible(true);
  };

  const saveProfile = async () => {
    const displayName = displayNameDraft.trim();
    if (!displayName) return;
    setSavingProfile(true);
    try {
      await updateProfile({
        displayName,
        bio: bioDraft.trim() || null,
      });
      setEditVisible(false);
      onProfileUpdated();
    } catch (cause) {
      Alert.alert(
        'Unable to update profile',
        cause instanceof Error ? cause.message : 'Please try again.',
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const actionInProgress = signingOut || deletingAccount;

  return (
    <>
      <View style={styles.heroCard}>
        <View style={styles.coverBanner} />
        <Pressable
          accessibilityLabel="Edit display name and bio"
          accessibilityRole="button"
          onPress={openEditor}
          style={styles.editButton}
        >
          <Ionicons color={colors.neutralIcon} name="pencil" size={17} />
        </Pressable>
        <View style={styles.avatar}>
          <Ionicons color="#FFFFFF" name="person" size={58} />
        </View>
        <Text style={styles.displayName}>
          {profile.displayName ?? 'Your account'}
        </Text>
        <Text style={styles.joinDate}>
          {formatJoinedSince(profile.memberSince)}
        </Text>
        {profile.bio ? (
          <Text style={styles.bio}>{profile.bio}</Text>
        ) : null}
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={onWrapped}
        style={styles.wrappedPlaceholder}
      >
        <View style={styles.wrappedPreviewBadge}>
          <Text style={styles.wrappedPreviewBadgeText}>2026 Wrapped</Text>
        </View>
        <Text style={styles.wrappedPreviewText}>
          View your Monthly &amp; Yearly mindful beauty recap
        </Text>
        <Ionicons color={colors.brand} name="arrow-forward" size={18} />
      </Pressable>

      <Text style={styles.sectionLabel}>Notifications</Text>
      <View style={styles.groupCard}>
        {([
          ['projectPanReminder', 'Project Pan Reminder'],
          ['wishlistReminder', 'Wishlist Reminder'],
          ['wrappedReminder', 'Wrapped Reminder'],
        ] as Array<[ReminderKey, string]>).map(([key, label], index, rows) => (
          <View
            key={key}
            style={[
              styles.row,
              index < rows.length - 1 && styles.rowDivider,
            ]}
          >
            <Text style={styles.rowText}>{label}</Text>
            <Switch
              onValueChange={(value) => setReminder(key, value)}
              trackColor={{ false: colors.switchInactive, true: '#DDA7B3' }}
              thumbColor={reminders[key] ? colors.brand : colors.switchThumb}
              value={reminders[key]}
            />
          </View>
        ))}
      </View>

      <Text style={styles.sectionLabel}>Account Actions</Text>
      <View style={styles.groupCard}>
        <Pressable
          accessibilityRole="button"
          onPress={onChangePassword}
          style={({ pressed }) => [
            styles.row,
            styles.rowDivider,
            pressed && styles.rowPressed,
          ]}
        >
          <Text style={styles.rowText}>Change password</Text>
          <Ionicons color={colors.textSecondary} name="chevron-forward" size={18} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: actionInProgress }}
          disabled={actionInProgress}
          onPress={onLogout}
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
        >
          {signingOut ? (
            <ActivityIndicator color={colors.brand} />
          ) : (
            <Text style={styles.rowText}>Log out</Text>
          )}
          {!signingOut ? (
            <Ionicons color={colors.textSecondary} name="chevron-forward" size={18} />
          ) : null}
        </Pressable>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: actionInProgress }}
        disabled={actionInProgress}
        onPress={onDeleteAccount}
        style={styles.deleteLink}
      >
        {deletingAccount ? (
          <ActivityIndicator color={colors.brand} />
        ) : (
          <Text style={styles.deleteLinkText}>Delete Account</Text>
        )}
      </Pressable>

      <Modal
        animationType="fade"
        onRequestClose={() => setEditVisible(false)}
        transparent
        visible={editVisible}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit profile</Text>
            <Text style={styles.fieldLabel}>Display name</Text>
            <TextInput
              maxLength={DISPLAY_NAME_MAX_LENGTH}
              onChangeText={setDisplayNameDraft}
              placeholder="Enter your display name"
              style={styles.input}
              value={displayNameDraft}
            />
            <Text style={styles.characterCount}>
              {displayNameDraft.length}/{DISPLAY_NAME_MAX_LENGTH}
            </Text>
            <Text style={styles.fieldLabel}>Bio</Text>
            <TextInput
              multiline
              maxLength={BIO_MAX_LENGTH}
              onChangeText={setBioDraft}
              placeholder="Enter your bio"
              style={[styles.input, styles.bioInput]}
              value={bioDraft}
            />
            <Text style={styles.characterCount}>
              {bioDraft.length}/{BIO_MAX_LENGTH}
            </Text>
            <View style={styles.modalActions}>
              <Pressable onPress={() => setEditVisible(false)} style={styles.modalCancel}>
                <Text>Cancel</Text>
              </Pressable>
              <Pressable
                disabled={savingProfile || !displayNameDraft.trim()}
                onPress={() => void saveProfile()}
                style={styles.modalSave}
              >
                {savingProfile ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalSaveText}>Save</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    alignItems: 'center',
    backgroundColor: colors.backgroundPrimary,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: spacing.lg,
    paddingBottom: spacing.md,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 1,
  },
  coverBanner: {
    width: '100%',
    height: 96,
    backgroundColor: '#FDECEC',
    borderTopLeftRadius: 15,
    borderTopRightRadius: 15,
  },
  editButton: {
    position: 'absolute',
    right: 12,
    top: 12,
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
    backgroundColor: colors.backgroundPrimary,
    borderColor: colors.border,
    borderWidth: 1,
  },
  avatar: {
    width: 88,
    height: 88,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -44,
    borderRadius: 44,
    borderWidth: 4,
    borderColor: colors.backgroundPrimary,
    backgroundColor: '#DFA7B1',
  },
  displayName: {
    color: '#7A2033',
    fontSize: 18,
    fontWeight: '700',
    marginTop: spacing.sm,
  },
  joinDate: {
    color: '#777777',
    fontSize: 12,
    marginTop: 3,
  },
  bio: {
    color: '#4A4A4A',
    fontSize: 13,
    marginTop: spacing.sm,
  },
  wrappedPlaceholder: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: 14,
    backgroundColor: colors.backgroundSecondary,
    borderColor: colors.border,
    borderWidth: 1,
    marginBottom: spacing.lg,
  },
  wrappedPreviewBadge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    backgroundColor: colors.brand,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
  },
  wrappedPreviewBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  wrappedPreviewText: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  sectionLabel: {
    color: colors.mutedText,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  groupCard: {
    overflow: 'hidden',
    borderRadius: 14,
    backgroundColor: colors.backgroundPrimary,
    borderColor: colors.border,
    borderWidth: 1,
    marginBottom: spacing.lg,
  },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
  },
  rowDivider: {
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
  },
  rowPressed: { backgroundColor: colors.backgroundSecondary },
  rowText: { color: colors.textPrimary, fontSize: 14, fontWeight: '500', flex: 1 },
  deleteLink: { alignSelf: 'center', paddingVertical: spacing.sm },
  deleteLinkText: {
    color: colors.mutedText,
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  modalBackdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
    padding: spacing.lg,
  },
  modalCard: {
    width: '100%',
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    padding: spacing.md,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', marginBottom: spacing.md },
  fieldLabel: {
    color: '#333333',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  input: {
    borderWidth: 1,
    borderColor: '#DDDDDD',
    borderRadius: 10,
    paddingHorizontal: spacing.sm,
    minHeight: 44,
    marginBottom: spacing.sm,
  },
  bioInput: { minHeight: 88, textAlignVertical: 'top', paddingVertical: spacing.sm },
  characterCount: {
    alignSelf: 'flex-end',
    color: '#777777',
    fontSize: 11,
    marginBottom: spacing.sm,
  },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
  modalCancel: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  modalSave: {
    minWidth: 72,
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 10,
    backgroundColor: '#7A2033',
  },
  modalSaveText: { color: '#FFFFFF', fontWeight: '700' },
});
