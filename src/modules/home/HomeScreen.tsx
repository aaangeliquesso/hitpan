import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import { BrandWordmark } from '../../shared/components/BrandWordmark';
import { StarRating } from '../../shared/components/StarRating';
import {
  getNavbarSafePadding,
  NAVBAR_HEIGHT,
} from '../../shared/ui/navigation';
import { colors, spacing } from '../../shared/ui/theme';
import type { VanityItem, WishlistItem } from '../../types';
import { AddWishlistItemModal } from '../wishlist/components/AddWishlistItemModal';
import {
  createWishlistItem,
  getWishlistItemsForAllYears,
  updateWishlistItem,
} from '../wishlist/services/wishlistService';
import { LogProgressModal } from '../project-pan/components/LogProgressModal';
import { ProgressBar } from '../project-pan/components/ProgressBar';
import { AddPanItemModal } from '../project-pan/components/AddPanItemModal';
import { createProgressLog } from '../project-pan/services/progressLogService';
import {
  getCurrentProgressPercentage,
  getProgressTextColor,
} from '../project-pan/progress';
import {
  createPanItem,
  getPanItems,
  type NewPanItemInput,
} from '../project-pan/services/panService';
import type { CreateProgressLogInput } from '../project-pan/services/progressLogService';
import type { CreateWishlistItemInput } from '../wishlist/services/wishlistService';
import { SelectPanProductModal } from './components/SelectPanProductModal';

const MAX_PENDING_WISHLIST_ITEMS = 3;
const MAX_SPOTLIGHT_PAN_ITEMS = 3;

function getErrorMessage(cause: unknown): string {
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
  return 'Please try again.';
}

function getCreatedAtTimestamp(item: WishlistItem): number {
  const timestamp = Date.parse(item.created_at);
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function formatAddedDate(createdAt: string): string {
  const timestamp = Date.parse(createdAt);
  if (!Number.isFinite(timestamp)) {
    return 'Added date unavailable';
  }

  const daysAgo = Math.max(
    0,
    Math.floor((Date.now() - timestamp) / (24 * 60 * 60 * 1000)),
  );
  if (daysAgo === 0) {
    return 'Added today';
  }
  if (daysAgo === 1) {
    return 'Added 1 day ago';
  }
  return `Added ${daysAgo} days ago`;
}

function getGreeting(hour: number): string {
  if (hour < 12) {
    return 'Good morning';
  }
  if (hour < 17) {
    return 'Good afternoon';
  }
  return 'Good evening';
}

function getCurrentDateLabel(date: Date): string {
  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
}

function getPanProgress(item: VanityItem): number {
  return Math.max(
    0,
    Math.min(
      100,
      getCurrentProgressPercentage(item, item.progress_logs?.[0]),
    ),
  );
}

function SectionHeading({
  icon,
  title,
  tint = colors.brand,
}: {
  icon: 'heart-outline' | 'leaf-outline';
  title: string;
  tint?: string;
}) {
  return (
    <View style={styles.sectionHeading}>
      <View style={[styles.sectionIcon, { backgroundColor: `${tint}14` }]}>
        <Ionicons color={tint} name={icon} size={17} />
      </View>
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const navbarSafePadding = getNavbarSafePadding(insets.bottom);
  const [wishlistItems, setWishlistItems] = useState<WishlistItem[]>([]);
  const [panItems, setPanItems] = useState<VanityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [addWishlistVisible, setAddWishlistVisible] = useState(false);
  const [addPanVisible, setAddPanVisible] = useState(false);
  const [panPickerVisible, setPanPickerVisible] = useState(false);
  const [selectedPanItem, setSelectedPanItem] = useState<VanityItem | null>(
    null,
  );
  const [updatingWishlistIds, setUpdatingWishlistIds] = useState<Set<string>>(
    () => new Set(),
  );
  const hasLoaded = useRef(false);
  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    const currentRequestId = ++requestId.current;
    setError(null);
    if (hasLoaded.current) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const [nextWishlistItems, nextPanItems] = await Promise.all([
        getWishlistItemsForAllYears(),
        getPanItems(),
      ]);
      if (currentRequestId !== requestId.current) {
        return;
      }

      setWishlistItems(nextWishlistItems);
      setPanItems(nextPanItems);
      hasLoaded.current = true;
    } catch (cause) {
      if (currentRequestId === requestId.current) {
        setError(getErrorMessage(cause));
      }
    } finally {
      if (currentRequestId === requestId.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
      return () => {
        requestId.current += 1;
      };
    }, [refresh]),
  );

  const unboughtItems = useMemo(
    () =>
      wishlistItems
        .filter((item) => !item.is_bought)
        .sort(
          (left, right) =>
            getCreatedAtTimestamp(left) - getCreatedAtTimestamp(right),
        ),
    [wishlistItems],
  );
  const pendingWishlistItems = unboughtItems.slice(
    0,
    MAX_PENDING_WISHLIST_ITEMS,
  );
  const activePanItems = useMemo(
    () =>
      panItems
        .filter(
          (item) =>
            item.status !== 'decluttered' &&
            getPanProgress(item) < 100,
        )
        .sort((left, right) => {
          const progressDifference =
            getPanProgress(right) - getPanProgress(left);
          return progressDifference || left.name.localeCompare(right.name);
        }),
    [panItems],
  );
  const spotlightItems = activePanItems.slice(0, MAX_SPOTLIGHT_PAN_ITEMS);
  const currentDate = new Date();

  async function saveWishlistItem(input: CreateWishlistItemInput) {
    const createdItem = await createWishlistItem(input);
    setWishlistItems((current) => [...current, createdItem]);
    setActionError(null);
  }

  async function savePanItem(input: NewPanItemInput) {
    const createdItem = await createPanItem(input);
    setPanItems((current) => [createdItem, ...current]);
    setActionError(null);
  }

  async function markWishlistItemBought(item: WishlistItem) {
    if (updatingWishlistIds.has(item.id)) {
      return;
    }

    setUpdatingWishlistIds((current) => new Set(current).add(item.id));
    setActionError(null);
    try {
      await updateWishlistItem(item.id, { is_bought: true });
      setWishlistItems((current) =>
        current.map((currentItem) =>
          currentItem.id === item.id
            ? { ...currentItem, is_bought: true }
            : currentItem,
        ),
      );
    } catch (cause) {
      setActionError(
        `Couldn't update "${item.item_name}". ${getErrorMessage(cause)}`,
      );
    } finally {
      setUpdatingWishlistIds((current) => {
        const next = new Set(current);
        next.delete(item.id);
        return next;
      });
    }
  }

  async function savePanProgress(input: CreateProgressLogInput) {
    const progressLog = await createProgressLog(input);
    setPanItems((current) =>
      current.map((item) =>
        item.id === input.vanityItemId
          ? {
              ...item,
              progress_logs: [
                {
                  photo_url: progressLog.photo_url,
                  logged_at: progressLog.logged_at,
                  progress_percentage: progressLog.progress_percentage,
                },
              ],
            }
          : item,
      ),
    );
    setActionError(null);
  }

  function openPanProgress(item: VanityItem) {
    setSelectedPanItem(item);
  }

  function handleQuickPanAction() {
    if (activePanItems.length === 1) {
      openPanProgress(activePanItems[0]);
      return;
    }
    setPanPickerVisible(true);
  }

  function choosePanProduct(item: VanityItem) {
    setPanPickerVisible(false);
    openPanProgress(item);
  }

  function addProductFromPicker() {
    setPanPickerVisible(false);
    requestAnimationFrame(() => setAddPanVisible(true));
  }

  if (loading && !hasLoaded.current) {
    return (
      <SafeAreaView edges={['top']} style={styles.screen}>
        <View style={styles.brandHeader}>
          <BrandWordmark width={116} />
        </View>
        <View style={styles.loadingState}>
          <ActivityIndicator color={colors.brand} size="large" />
          <Text style={styles.loadingText}>Gathering your daily pulse...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error && !hasLoaded.current) {
    return (
      <SafeAreaView edges={['top']} style={styles.screen}>
        <View style={styles.brandHeader}>
          <BrandWordmark width={116} />
        </View>
        <View style={styles.errorState}>
          <View style={styles.errorIcon}>
            <Ionicons color={colors.brand} name="cloud-offline-outline" size={24} />
          </View>
          <Text style={styles.errorTitle}>Your daily pulse is unavailable</Text>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void refresh()}
            style={({ pressed }) => [
              styles.retryButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Text style={styles.retryButtonText}>Try Again</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.brandHeader}>
        <BrandWordmark width={116} />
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
            onRefresh={() => void refresh()}
            refreshing={refreshing}
            tintColor={colors.brand}
          />
        }
        showsVerticalScrollIndicator={false}
        style={styles.scrollView}
      >
        <View style={styles.hero}>
          <View style={styles.heroLabel}>
            <View style={styles.heroDot} />
            <Text style={styles.eyebrow}>YOUR DAILY PULSE</Text>
          </View>
          <Text style={styles.greeting}>
            {getGreeting(currentDate.getHours())}, let's make mindful choices.
          </Text>
          <Text style={styles.date}>{getCurrentDateLabel(currentDate)}</Text>
          <View style={styles.mindfulNote}>
            <Ionicons color={colors.success} name="leaf-outline" size={17} />
            <Text style={styles.mindfulText}>
              Small choices, less waste. Inspired by UN SDG 12: Responsible
              Consumption and Production.
            </Text>
          </View>
        </View>

        {error || actionError ? (
          <View style={styles.errorBanner}>
            <Ionicons color={colors.error} name="alert-circle-outline" size={18} />
            <Text style={styles.errorBannerText}>{actionError ?? error}</Text>
          </View>
        ) : null}

        <View style={styles.scorecards}>
          <View style={[styles.scorecard, styles.unboughtScorecard]}>
            <View style={styles.scoreIcon}>
              <Ionicons
                color={colors.success}
                name="heart-outline"
                size={18}
              />
            </View>
            <Text style={[styles.scoreValue, styles.sageText]}>
              {unboughtItems.length}
            </Text>
            <Text style={styles.scoreLabel}>Unbought wishlist items</Text>
          </View>
          <View style={[styles.scorecard, styles.panScorecard]}>
            <View style={[styles.scoreIcon, styles.panScoreIcon]}>
              <Ionicons color={colors.brand} name="disc-outline" size={18} />
            </View>
            <Text style={[styles.scoreValue, styles.burgundyText]}>
              {activePanItems.length}
            </Text>
            <Text style={styles.scoreLabel}>Active pan items</Text>
          </View>
        </View>

        <View style={styles.quickActions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setAddWishlistVisible(true)}
            style={({ pressed }) => [
              styles.quickAction,
              styles.addWishlistButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Ionicons color={colors.backgroundPrimary} name="add" size={21} />
            <Text style={styles.addWishlistText}>Add Wishlist Item</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={handleQuickPanAction}
            style={({ pressed }) => [
              styles.quickAction,
              styles.logPanButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <Ionicons
              color={colors.backgroundPrimary}
              name="leaf-outline"
              size={18}
            />
            <Text style={styles.logPanText}>Log Pan Progress</Text>
          </Pressable>
        </View>
        {!activePanItems.length ? (
          <Text style={styles.quickActionHint}>
            Add a product in Project Pan to start logging usage.
          </Text>
        ) : null}

        <View style={styles.section}>
          <SectionHeading
            icon="heart-outline"
            title="Still Thinking About..."
            tint={colors.success}
          />
          {pendingWishlistItems.length ? (
            <View style={styles.cards}>
              {pendingWishlistItems.map((item) => {
                const isUpdating = updatingWishlistIds.has(item.id);
                return (
                  <View key={item.id} style={styles.wishlistCard}>
                    <View style={styles.wishlistDetails}>
                      <Text numberOfLines={2} style={styles.itemName}>
                        {item.item_name}
                      </Text>
                      <Text style={styles.itemDate}>
                        {formatAddedDate(item.created_at)}
                      </Text>
                      <View
                        style={[
                          styles.needBadge,
                          item.is_need ? styles.needBadgeActive : styles.wantBadge,
                        ]}
                      >
                        <Text
                          style={[
                            styles.needBadgeText,
                            !item.is_need && styles.wantBadgeText,
                          ]}
                        >
                          {item.is_need ? 'Need' : 'Want'}
                        </Text>
                      </View>
                    </View>
                    <Pressable
                      accessibilityLabel={`Mark ${item.item_name} as bought`}
                      accessibilityRole="checkbox"
                      accessibilityState={{
                        checked: item.is_bought,
                        disabled: isUpdating,
                      }}
                      disabled={isUpdating}
                      onPress={() => void markWishlistItemBought(item)}
                      style={({ pressed }) => [
                        styles.boughtCheck,
                        pressed && !isUpdating && styles.checkPressed,
                        isUpdating && styles.checkDisabled,
                      ]}
                    >
                      {isUpdating ? (
                        <ActivityIndicator color={colors.brand} size="small" />
                      ) : (
                        <Ionicons
                          color={colors.mutedText}
                          name="square-outline"
                          size={25}
                        />
                      )}
                      <Text style={styles.boughtCheckText}>Bought</Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <Ionicons
                color={colors.success}
                name="checkmark-circle-outline"
                size={24}
              />
              <Text style={styles.emptyText}>
                No pending wishlist items right now
              </Text>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <SectionHeading icon="leaf-outline" title="Almost Empty" />
          {spotlightItems.length ? (
            <View style={styles.cards}>
              {spotlightItems.map((item) => {
                const progress = getPanProgress(item);
                return (
                  <Pressable
                    accessibilityLabel={`Log progress for ${item.name}, ${progress}% complete`}
                    accessibilityRole="button"
                    key={item.id}
                    onPress={() => openPanProgress(item)}
                    style={({ pressed }) => [
                      styles.panCard,
                      pressed && styles.cardPressed,
                    ]}
                  >
                    <View style={styles.panCardHeader}>
                      <View style={styles.panDetails}>
                        <Text numberOfLines={1} style={styles.itemName}>
                          {item.name}
                        </Text>
                        <View style={styles.panMeta}>
                          <View style={styles.categoryBadge}>
                            <Text numberOfLines={1} style={styles.categoryText}>
                              {item.category}
                            </Text>
                          </View>
                          <StarRating rating={item.rating ?? 0} />
                        </View>
                      </View>
                      <Ionicons
                        color={colors.brand}
                        name="add-circle-outline"
                        size={23}
                      />
                    </View>
                    <View style={styles.progressRow}>
                      <View style={styles.progressTrack}>
                        <ProgressBar progress={progress} />
                      </View>
                      <Text
                        style={[
                          styles.progressText,
                          { color: getProgressTextColor(progress) },
                        ]}
                      >
                        {progress}%
                      </Text>
                    </View>
                    <Text style={styles.tapHint}>Tap to log progress</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <Ionicons
                color={panItems.length ? colors.success : colors.brand}
                name={panItems.length ? 'checkmark-circle-outline' : 'cube-outline'}
                size={24}
              />
              <Text style={styles.emptyText}>
                {panItems.length
                  ? "You're all caught up. Your products are finished or out of rotation."
                  : 'No Project Pan products yet. Add something you own to begin your pan journey.'}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      <AddWishlistItemModal
        onClose={() => setAddWishlistVisible(false)}
        onSave={saveWishlistItem}
        visible={addWishlistVisible}
      />
      <AddPanItemModal
        onClose={() => setAddPanVisible(false)}
        onSave={savePanItem}
        visible={addPanVisible}
      />
      <SelectPanProductModal
        onAddProduct={addProductFromPicker}
        onClose={() => setPanPickerVisible(false)}
        onSelect={choosePanProduct}
        products={activePanItems}
        visible={panPickerVisible}
      />
      {selectedPanItem ? (
        <LogProgressModal
          currentProgress={getPanProgress(selectedPanItem)}
          itemId={selectedPanItem.id}
          itemName={selectedPanItem.name}
          onClose={() => setSelectedPanItem(null)}
          onSave={savePanProgress}
          visible
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  brandHeader: {
    alignItems: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.md,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    gap: spacing.lg,
  },
  hero: {
    gap: spacing.xs,
  },
  heroLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  heroDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.success,
  },
  eyebrow: {
    color: colors.success,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  greeting: {
    color: colors.text,
    fontSize: 25,
    lineHeight: 31,
    fontWeight: '700',
  },
  date: {
    color: colors.mutedText,
    fontSize: 15,
    fontWeight: '500',
  },
  mindfulNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginTop: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.wishlistNeedSurface,
    borderRadius: 14,
  },
  mindfulText: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.sm,
    backgroundColor: colors.errorSurface,
    borderRadius: 10,
  },
  errorBannerText: {
    flex: 1,
    color: colors.error,
    fontSize: 12,
    lineHeight: 17,
  },
  scorecards: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  scorecard: {
    flex: 1,
    minHeight: 104,
    padding: spacing.md,
    alignItems: 'flex-start',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 16,
    gap: spacing.xs,
  },
  unboughtScorecard: {
    backgroundColor: colors.wishlistNeedSurface,
    borderColor: 'rgba(74, 124, 89, 0.18)',
  },
  panScorecard: {
    backgroundColor: colors.brandSurface,
    borderColor: 'rgba(122, 32, 51, 0.14)',
  },
  scoreIcon: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
    backgroundColor: colors.backgroundPrimary,
  },
  panScoreIcon: {
    backgroundColor: colors.backgroundPrimary,
  },
  scoreValue: {
    fontSize: 25,
    lineHeight: 29,
    fontWeight: '800',
  },
  sageText: {
    color: colors.success,
  },
  burgundyText: {
    color: colors.brand,
  },
  scoreLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 16,
  },
  quickActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  quickAction: {
    flex: 1,
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: 13,
  },
  addWishlistButton: {
    backgroundColor: colors.brand,
  },
  logPanButton: {
    backgroundColor: colors.success,
  },
  addWishlistText: {
    color: colors.backgroundPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  logPanText: {
    color: colors.backgroundPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  quickActionHint: {
    marginTop: -spacing.md,
    color: colors.mutedText,
    fontSize: 12,
    textAlign: 'center',
  },
  section: {
    gap: spacing.sm,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sectionIcon: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
  },
  cards: {
    gap: spacing.sm,
  },
  wishlistCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.backgroundPrimary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
  },
  wishlistDetails: {
    flex: 1,
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  itemName: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '700',
  },
  itemDate: {
    color: colors.mutedText,
    fontSize: 12,
  },
  needBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: 9,
  },
  needBadgeActive: {
    backgroundColor: colors.wishlistNeedSurface,
  },
  wantBadge: {
    backgroundColor: colors.brandSurface,
  },
  needBadgeText: {
    color: colors.success,
    fontSize: 11,
    fontWeight: '700',
  },
  wantBadgeText: {
    color: colors.brand,
  },
  boughtCheck: {
    minWidth: 56,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  checkPressed: {
    opacity: 0.65,
  },
  checkDisabled: {
    opacity: 0.6,
  },
  boughtCheckText: {
    color: colors.mutedText,
    fontSize: 10,
    fontWeight: '600',
  },
  emptyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.backgroundPrimary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
  },
  emptyText: {
    flex: 1,
    color: colors.mutedText,
    fontSize: 13,
    lineHeight: 19,
  },
  panCard: {
    padding: spacing.md,
    backgroundColor: colors.backgroundPrimary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    gap: spacing.sm,
    shadowColor: colors.text,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  cardPressed: {
    opacity: 0.86,
  },
  panCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  panDetails: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },
  panMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  categoryBadge: {
    maxWidth: 150,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    backgroundColor: colors.warmWhite,
    borderRadius: 10,
  },
  categoryText: {
    color: colors.mutedText,
    fontSize: 11,
    fontWeight: '600',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  progressTrack: {
    flex: 1,
  },
  progressText: {
    minWidth: 38,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'right',
  },
  tapHint: {
    color: colors.mutedText,
    fontSize: 11,
    textAlign: 'right',
  },
  buttonPressed: {
    opacity: 0.82,
  },
  loadingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  loadingText: {
    color: colors.mutedText,
    fontSize: 14,
  },
  errorState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  errorIcon: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 28,
    backgroundColor: colors.brandSurface,
  },
  errorTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  errorText: {
    color: colors.mutedText,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  retryButton: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.brand,
    borderRadius: 12,
  },
  retryButtonText: {
    color: colors.backgroundPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
});
