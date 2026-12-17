import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { ConfirmationModal } from '../../shared/components/ConfirmationModal';
import {
  getNavbarSafePadding,
  NAVBAR_HEIGHT,
} from '../../shared/ui/navigation';
import { colors, spacing } from '../../shared/ui/theme';
import { ProfileSummary } from './components/ProfileSummary';
import {
  AccountDeletedSignOutError,
  deleteUserAccount,
  getProfileSummary,
  type ProfileSummaryData,
} from './services/profileService';

function getErrorMessage(cause: unknown, fallback: string): string {
  if (cause instanceof Error) {
    return cause.message;
  }
  if (
    typeof cause === 'object' &&
    cause !== null &&
    'message' in cause &&
    typeof cause.message === 'string'
  ) {
    return cause.message;
  }
  return typeof cause === 'string' && cause.trim() ? cause : fallback;
}

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const navbarSafePadding = getNavbarSafePadding(insets.bottom);
  const [profile, setProfile] = useState<ProfileSummaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [logoutConfirmationVisible, setLogoutConfirmationVisible] =
    useState(false);
  const [deleteConfirmationVisible, setDeleteConfirmationVisible] =
    useState(false);
  const [passwordResetVisible, setPasswordResetVisible] = useState(false);
  const [sendingPasswordReset, setSendingPasswordReset] = useState(false);
  const accountActionInProgress = useRef(false);
  const loadRequestId = useRef(0);

  const loadProfile = useCallback(async () => {
    const requestId = ++loadRequestId.current;
    setLoading(true);
    setError(null);

    try {
      const summary = await getProfileSummary();
      if (requestId === loadRequestId.current) {
        setProfile(summary);
      }
    } catch (cause) {
      if (requestId === loadRequestId.current) {
        setError(getErrorMessage(cause, 'Unable to load your profile.'));
      }
    } finally {
      if (requestId === loadRequestId.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadProfile();
    return () => {
      loadRequestId.current += 1;
    };
  }, [loadProfile]);

  const handleLogout = async () => {
    if (accountActionInProgress.current) {
      return;
    }

    accountActionInProgress.current = true;
    setSigningOut(true);

    try {
      const { error: signOutError } = await supabase.auth.signOut();

      if (signOutError) {
        throw signOutError;
      }
    } catch (cause) {
      accountActionInProgress.current = false;
      setSigningOut(false);
      Alert.alert(
        'Unable to log out',
        cause instanceof Error ? cause.message : 'Please try again.',
      );
      return;
    }

    router.replace('/auth/login');
  };

  const confirmLogout = () => {
    setLogoutConfirmationVisible(true);
  };

  const handleDeleteAccount = async () => {
    if (accountActionInProgress.current) {
      return;
    }

    accountActionInProgress.current = true;
    setDeletingAccount(true);

    try {
      await deleteUserAccount();
    } catch (cause) {
      accountActionInProgress.current = false;
      setDeletingAccount(false);

      if (cause instanceof AccountDeletedSignOutError) {
        router.replace('/auth/login');
        Alert.alert('Account deleted', cause.message);
        return;
      }

      Alert.alert(
        'Unable to delete account',
        cause instanceof Error ? cause.message : 'Please try again.',
      );
      return;
    }

    router.replace('/auth/login');
  };

  const confirmDeleteAccount = () => {
    setDeleteConfirmationVisible(true);
  };

  const sendPasswordReset = async () => {
    if (!profile?.email) {
      Alert.alert('Unable to reset password', 'Your account email is unavailable.');
      return;
    }

    setSendingPasswordReset(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(profile.email, {
        redirectTo: 'hitpan://reset-password',
      });
      if (error) throw error;
      Alert.alert(
        'Password reset email sent',
        'Check your email for instructions to update your password.',
      );
    } catch (cause) {
      Alert.alert(
        'Unable to send reset email',
        cause instanceof Error ? cause.message : 'Please try again.',
      );
    } finally {
      setSendingPasswordReset(false);
    }
  };

  return (
    <>
      <SafeAreaView edges={['top']} style={styles.screen}>
        <View style={styles.brandHeader}>
          <Text style={styles.wordmark}>hitpan</Text>
        </View>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            {
              paddingBottom: navbarSafePadding + NAVBAR_HEIGHT + spacing.md,
            },
          ]}
          refreshControl={
            <RefreshControl
              colors={[colors.brand]}
              onRefresh={() => void loadProfile()}
              refreshing={loading}
              tintColor={colors.brand}
            />
          }
          showsVerticalScrollIndicator={false}
          style={styles.scrollView}
        >
          {loading && !profile ? (
            <View style={styles.status}>
              <ActivityIndicator color={colors.brand} />
              <Text style={styles.statusText}>Loading your profile...</Text>
            </View>
          ) : error && !profile ? (
            <View style={styles.errorCard}>
              <View style={styles.errorHeading}>
                <View style={styles.errorIcon}>
                  <Text style={styles.errorIconText}>!</Text>
                </View>
                <Text style={styles.errorTitle}>Profile unavailable</Text>
              </View>
              <Text style={styles.error}>{error}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => void loadProfile()}
                style={({ pressed }) => [
                  styles.retryButton,
                  pressed && styles.retryButtonPressed,
                ]}
              >
                <Text style={styles.retryText}>Try Again</Text>
              </Pressable>
            </View>
          ) : (
            <>
              {error ? (
                <View style={styles.refreshError}>
                  <Text style={styles.error}>{error}</Text>
                </View>
              ) : null}
              <ProfileSummary
                deletingAccount={deletingAccount}
                profile={profile}
                onDeleteAccount={confirmDeleteAccount}
                onLogout={confirmLogout}
                onChangePassword={() => setPasswordResetVisible(true)}
                onWrapped={() => router.push('/wrapped')}
                onProfileUpdated={() => void loadProfile()}
                signingOut={signingOut}
              />
            </>
          )}
        </ScrollView>
      </SafeAreaView>
      <ConfirmationModal
        cancelText="Go Back"
        confirmText="Log Out"
        loading={signingOut}
        message="Are you sure you want to log out?"
        onCancel={() => setLogoutConfirmationVisible(false)}
        onConfirm={() => {
          setLogoutConfirmationVisible(false);
          void handleLogout();
        }}
        title="Log out?"
        variant="neutral"
        visible={logoutConfirmationVisible}
      />
      <ConfirmationModal
        cancelText="Keep Account"
        confirmText="Delete"
        loading={deletingAccount}
        message="Deleting your account is irreversible. Your Project Pan and Wishlist records, progress photos, and profile data will be permanently deleted."
        onCancel={() => setDeleteConfirmationVisible(false)}
        onConfirm={() => void handleDeleteAccount()}
        title="Delete account?"
        variant="destructive"
        visible={deleteConfirmationVisible}
      />
      <ConfirmationModal
        cancelText="Cancel"
        confirmText="Send Email"
        loading={sendingPasswordReset}
        message="Send a password reset link to the email address on this account?"
        onCancel={() => setPasswordResetVisible(false)}
        onConfirm={() => {
          setPasswordResetVisible(false);
          void sendPasswordReset();
        }}
        title="Change password?"
        variant="neutral"
        visible={passwordResetVisible}
      />
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  content: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  scrollView: {
    flex: 1,
  },
  status: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    gap: spacing.sm,
  },
  statusText: {
    color: colors.mutedText,
    fontSize: 14,
  },
  errorCard: {
    padding: spacing.lg,
    backgroundColor: colors.backgroundPrimary,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 18,
    gap: spacing.md,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  errorHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  errorIcon: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: colors.errorSurface,
  },
  errorIconText: {
    color: colors.error,
    fontSize: 18,
    fontWeight: '700',
  },
  errorTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  refreshError: {
    padding: spacing.sm,
    backgroundColor: colors.errorSurface,
    borderRadius: 10,
  },
  brandHeader: {
    alignItems: 'flex-start',
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
  wordmark: {
    color: '#7A2033',
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  error: {
    color: colors.error,
    fontSize: 14,
    lineHeight: 20,
  },
  retryButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.brand,
    borderRadius: 10,
  },
  retryButtonPressed: {
    backgroundColor: colors.brandSurface,
  },
  retryText: {
    color: colors.brand,
    fontSize: 14,
    fontWeight: '700',
  },
});
