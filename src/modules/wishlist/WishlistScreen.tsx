import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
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
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { BrandWordmark } from '../../shared/components/BrandWordmark';
import { ConfirmationModal } from '../../shared/components/ConfirmationModal';
import { AddWishlistItemModal } from './components/AddWishlistItemModal';
import {
  getNavbarSafePadding,
  NAVBAR_HEIGHT,
} from '../../shared/ui/navigation';
import { colors, spacing } from '../../shared/ui/theme';
import type { WishlistItem } from '../../types';
import { useWishlist } from './hooks/useWishlist';
import { WishlistItemRow } from './components/WishlistItemRow';
import { WishlistYearFilter } from './components/WishlistYearFilter';
import {
  deleteWishlistItems,
  getWishlistMonthsWithItems,
  getWishlistItemsForYear,
} from './services/wishlistService';
import {
  filterWishlistByYear,
  getAvailableWishlistYears,
  getWishlistItemYear,
} from './years';

interface DayGroup {
  key: string;
  label: string;
  items: WishlistItem[];
  sortDate: number;
}

interface YearGroup {
  year: number;
  days: DayGroup[];
}

type WishlistView = 'wishlist' | 'insights';

function getDayGroup(item: WishlistItem) {
  const timestamp = Date.parse(item.created_at);
  if (Number.isFinite(timestamp)) {
    const date = new Date(timestamp);
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth();
    const day = date.getUTCDate();
    return {
      key: `${year}-${month + 1}-${day}`,
      label: date.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      }),
      sortDate: Date.UTC(year, month, day),
    };
  }

  const monthIndex = new Date(`${item.month_name} 1, ${item.year}`).getMonth();
  const sortDate = Number.isFinite(monthIndex)
    ? Date.UTC(item.year, monthIndex, item.day)
    : 0;
  return {
    key: `${item.year}-${item.month_name}-${item.day}`,
    label: `${item.month_name} ${item.day}, ${item.year}`,
    sortDate,
  };
}

function createGroups(items: WishlistItem[]): DayGroup[] {
  const byDate = new Map<string, DayGroup>();
  for (const item of items) {
    const date = getDayGroup(item);
    const group = byDate.get(date.key) ?? { ...date, items: [] };
    group.items.push(item);
    byDate.set(date.key, group);
  }

  return [...byDate.values()]
    .map((group) => ({
      ...group,
      items: group.items.sort(
        (left, right) =>
          Date.parse(right.created_at) - Date.parse(left.created_at),
      ),
    }))
    .sort((left, right) => right.sortDate - left.sortDate);
}

function getItemYear(item: WishlistItem): number {
  return getWishlistItemYear(item) ?? item.year;
}

function createYearGroups(items: WishlistItem[]): YearGroup[] {
  const itemsByYear = new Map<number, WishlistItem[]>();
  for (const item of items) {
    const year = getItemYear(item);
    const yearItems = itemsByYear.get(year) ?? [];
    yearItems.push(item);
    itemsByYear.set(year, yearItems);
  }

  return [...itemsByYear.entries()]
    .sort(([left], [right]) => right - left)
    .map(([year, yearItems]) => ({
      year,
      days: createGroups(yearItems),
    }));
}

export default function WishlistScreen() {
  const insets = useSafeAreaInsets();
  const navbarSafePadding = getNavbarSafePadding(insets.bottom);
  const [activeView, setActiveView] = useState<WishlistView>('wishlist');
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [draftYear, setDraftYear] = useState<number | null>(null);
  const [draftMonth, setDraftMonth] = useState<number | null>(null);
  const [monthsWithItems, setMonthsWithItems] = useState<number[]>([]);
  const [monthsLoading, setMonthsLoading] = useState(false);
  const [monthsError, setMonthsError] = useState<Error | null>(null);
  const [mindfulItems, setMindfulItems] = useState<WishlistItem[]>([]);
  const [mindfulLoading, setMindfulLoading] = useState(true);
  const [mindfulError, setMindfulError] = useState<Error | null>(null);
  const [mindfulExpanded, setMindfulExpanded] = useState(true);
  const loadMindfulItems = useCallback(async () => {
    setMindfulLoading(true);
    setMindfulError(null);
    try {
      setMindfulItems(await getWishlistItemsForYear(2026));
    } catch (cause) {
      setMindfulError(
        cause instanceof Error
          ? cause
          : new Error('Unable to load 2026 wishlist analytics.'),
      );
    } finally {
      setMindfulLoading(false);
    }
  }, []);
  const {
    items,
    accountCreatedAt,
    loading,
    loadingMore,
    error,
    refresh,
    loadMore,
    addItem,
    updateItem,
    removeItems,
    savingIds,
  } = useWishlist(selectedYear, selectedMonth);
  const currentYear = new Date().getUTCFullYear();
  const [expandedYear, setExpandedYear] = useState<number | null>(null);
  const initializedAccordion = useRef(false);
  const [yearFilterVisible, setYearFilterVisible] = useState(false);
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [deleteConfirmationVisible, setDeleteConfirmationVisible] =
    useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  useFocusEffect(
    useCallback(
      () => {
        void loadMindfulItems();
        return () => {
          setIsSelectionMode(false);
          setSelectedIds(new Set());
          setDeleteConfirmationVisible(false);
        };
      },
      [loadMindfulItems],
    ),
  );

  useEffect(() => {
    if (!yearFilterVisible || draftYear === null) {
      setMonthsWithItems([]);
      setMonthsLoading(false);
      setMonthsError(null);
      return;
    }

    let cancelled = false;
    setMonthsWithItems([]);
    setMonthsLoading(true);
    setMonthsError(null);

    void getWishlistMonthsWithItems(draftYear)
      .then((months) => {
        if (!cancelled) {
          setMonthsWithItems(months);
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setMonthsError(
            cause instanceof Error
              ? cause
              : new Error('Unable to load months for this year.'),
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setMonthsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [draftYear, yearFilterVisible]);
  const availableYears = useMemo(
    () => getAvailableWishlistYears(items, accountCreatedAt, currentYear),
    [accountCreatedAt, currentYear, items],
  );
  const filteredItems = useMemo(
    () => filterWishlistByYear(items, selectedYear, selectedMonth),
    [items, selectedMonth, selectedYear],
  );
  const yearGroups = useMemo(
    () => createYearGroups(filteredItems),
    [filteredItems],
  );
  const allYearGroups = useMemo(() => createYearGroups(items), [items]);
  const mindfulSummary = useMemo(() => {
    const total = mindfulItems.length;
    const bought = mindfulItems.filter((item) => item.is_bought).length;
    const unbought = total - bought;
    const needs = mindfulItems.filter((item) => item.is_need).length;
    const wants = total - needs;
    const unboughtPercentage = total
      ? Math.round((unbought / total) * 100)
      : 0;
    return {
      total,
      bought,
      unbought,
      needs,
      wants,
      unboughtPercentage,
      boughtPercentage: 100 - unboughtPercentage,
    };
  }, [mindfulItems]);
  const activeFilterCount =
    (selectedYear === null ? 0 : 1) + (selectedMonth === null ? 0 : 1);
  const visibleIds = filteredItems.map((item) => item.id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));

  function startSelection(id: string) {
    setIsSelectionMode(true);
    setSelectedIds((current) => new Set(current).add(id));
  }

  function toggleSelection(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function clearSelection() {
    setIsSelectionMode(false);
    setSelectedIds(new Set());
  }

  function toggleSelectAll() {
    setSelectedIds(
      allVisibleSelected ? new Set() : new Set(visibleIds),
    );
  }

  async function deleteSelectedItems() {
    const ids = [...selectedIds];
    if (ids.length === 0 || bulkDeleting) {
      return;
    }

    setBulkDeleting(true);
    try {
      await deleteWishlistItems(ids);
      removeItems(ids);
      setDeleteConfirmationVisible(false);
      clearSelection();
    } catch (cause) {
      Alert.alert(
        'Wishlist items not deleted',
        cause instanceof Error ? cause.message : 'Please try again.',
      );
    } finally {
      setBulkDeleting(false);
    }
  }
  useEffect(() => {
    if (!loading && !initializedAccordion.current) {
      setExpandedYear(yearGroups[0]?.year ?? currentYear);
      initializedAccordion.current = true;
    }
  }, [currentYear, loading, yearGroups]);

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.brandHeader}>
        <BrandWordmark width={116} />
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        onScroll={({ nativeEvent }) => {
          const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
          if (
            activeView === 'wishlist' &&
            contentOffset.y + layoutMeasurement.height >=
            contentSize.height - 300
          ) {
            void loadMore();
          }
        }}
        scrollEventThrottle={300}
        refreshControl={
          <RefreshControl
            onRefresh={() => {
              clearSelection();
              void refresh();
              void loadMindfulItems();
            }}
            refreshing={activeView === 'wishlist' ? loading : mindfulLoading}
            tintColor={colors.brand}
          />
        }
      >
        <View style={styles.titleRow}>
          <Text style={styles.title}>My Wishlist</Text>
          {activeView === 'wishlist' ? (
            <Pressable
              accessibilityLabel="Filter wishlist by year and month"
              accessibilityRole="button"
              onPress={() => {
                clearSelection();
                setDraftYear(selectedYear);
                setDraftMonth(selectedMonth);
                setYearFilterVisible(true);
              }}
              style={styles.filterButton}
            >
              <Ionicons
                color={colors.neutralIcon}
                name="options-outline"
                size={20}
              />
            </Pressable>
          ) : null}
        </View>
        <View style={styles.segmentedControl}>
          {(['wishlist', 'insights'] as const).map((view) => (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: activeView === view }}
              key={view}
              onPress={() => {
                if (view === 'insights') clearSelection();
                setActiveView(view);
              }}
              style={[
                styles.segmentButton,
                activeView === view && styles.activeSegmentButton,
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  activeView === view && styles.activeSegmentText,
                ]}
              >
                {view === 'wishlist' ? 'Wishlist' : 'Insights'}
              </Text>
            </Pressable>
          ))}
        </View>
        {activeView === 'insights' ? (
        <View style={styles.mindfulCard}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: mindfulExpanded }}
            onPress={() => setMindfulExpanded((expanded) => !expanded)}
            style={styles.mindfulHeader}
          >
            <View style={styles.mindfulHeading}>
              <Text style={styles.mindfulTitle}>
                2026 Mindful Spending Overview
              </Text>
              <Text style={styles.mindfulSubtitle}>
                {mindfulSummary.total}{' '}
                {mindfulSummary.total === 1 ? 'wishlist item' : 'wishlist items'}
              </Text>
            </View>
            <Ionicons
              color={colors.mutedText}
              name={mindfulExpanded ? 'chevron-up' : 'chevron-down'}
              size={18}
            />
          </Pressable>
          {mindfulExpanded ? (
            <View style={styles.mindfulDetails}>
              {mindfulLoading ? (
                <ActivityIndicator color={colors.brand} />
              ) : mindfulError ? (
                <Text accessibilityRole="alert" style={styles.error}>
                  {mindfulError.message}
                </Text>
              ) : (
                <>
                  <Text style={styles.mindfulSectionTitle}>
                    Mindful Spending Ratio
                  </Text>
                  <View style={styles.mindfulRatioLabels}>
                    <Text style={styles.mindfulUnboughtText}>
                      Unbought {mindfulSummary.unboughtPercentage}% ·{' '}
                      {mindfulSummary.unbought}
                    </Text>
                    <Text style={styles.mindfulBoughtText}>
                      Bought {mindfulSummary.boughtPercentage}% ·{' '}
                      {mindfulSummary.bought}
                    </Text>
                  </View>
                  <View
                    accessibilityLabel={`${mindfulSummary.unboughtPercentage}% unbought, ${mindfulSummary.boughtPercentage}% bought`}
                    accessibilityRole="progressbar"
                    style={styles.mindfulRatioTrack}
                  >
                    {mindfulSummary.total > 0 ? (
                      <>
                        <View
                          style={[
                            styles.mindfulUnboughtBar,
                            { width: `${mindfulSummary.unboughtPercentage}%` },
                          ]}
                        />
                        <View
                          style={[
                            styles.mindfulBoughtBar,
                            { width: `${mindfulSummary.boughtPercentage}%` },
                          ]}
                        />
                      </>
                    ) : null}
                  </View>
                  <Text style={styles.mindfulSectionTitle}>
                    Need vs. Want Split
                  </Text>
                  <View style={styles.mindfulSplit}>
                    <View style={styles.needPill}>
                      <Text style={styles.needPillText}>
                        Need · {mindfulSummary.needs}
                      </Text>
                    </View>
                    <View style={styles.wantPill}>
                      <Text style={styles.wantPillText}>
                        Want · {mindfulSummary.wants}
                      </Text>
                    </View>
                  </View>
                </>
              )}
            </View>
          ) : null}
        </View>
        ) : null}
        {activeView === 'wishlist' ? (
        <>
        {isSelectionMode ? (
          <View style={styles.selectionBar}>
            <Pressable
              accessibilityLabel="Exit selection mode"
              accessibilityRole="button"
              onPress={clearSelection}
              style={styles.selectionCloseButton}
            >
              <Ionicons color={colors.mutedText} name="close" size={18} />
            </Pressable>
            <Text style={styles.selectionCount}>
              {selectedIds.size} selected
            </Text>
            <Pressable
              accessibilityLabel={
                allVisibleSelected
                  ? 'Clear selected wishlist items'
                  : 'Select all loaded wishlist items'
              }
              accessibilityRole="button"
              onPress={toggleSelectAll}
              style={styles.selectAllButton}
            >
              <Text style={styles.selectAllText}>
                {allVisibleSelected ? 'Clear' : 'Select all'}
              </Text>
            </Pressable>
            <Pressable
              accessibilityLabel="Delete selected wishlist items"
              accessibilityRole="button"
              disabled={selectedIds.size === 0 || bulkDeleting}
              onPress={() => setDeleteConfirmationVisible(true)}
              style={({ pressed }) => [
                styles.bulkDeleteButton,
                (selectedIds.size === 0 || bulkDeleting) &&
                  styles.bulkDeleteButtonDisabled,
                pressed &&
                  selectedIds.size > 0 &&
                  !bulkDeleting &&
                  styles.bulkDeleteButtonPressed,
              ]}
            >
              <Ionicons
                color={colors.backgroundPrimary}
                name="trash-outline"
                size={16}
              />
              <Text style={styles.bulkDeleteText}>Delete</Text>
            </Pressable>
          </View>
        ) : null}
        {activeFilterCount > 0 ? (
          <View style={styles.activeFilterRow}>
            <Text style={styles.activeFilterText}>
              {activeFilterCount} filter
              {activeFilterCount === 1 ? '' : 's'} selected
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                clearSelection();
                setSelectedYear(null);
                setSelectedMonth(null);
                setExpandedYear(allYearGroups[0]?.year ?? currentYear);
              }}
              style={styles.clearFiltersButton}
            >
              <Text style={styles.clearFiltersText}>Clear all</Text>
            </Pressable>
          </View>
        ) : null}

        {loading && !items.length ? (
          <ActivityIndicator color={colors.brand} style={styles.loader} />
        ) : error && !items.length ? (
          <Text style={styles.error}>{error.message}</Text>
        ) : items.length === 0 &&
          selectedYear === null &&
          selectedMonth === null ? (
          <View style={styles.emptyStateCard}>
            <Ionicons
              color={colors.mutedText}
              name="bookmark-outline"
              size={32}
            />
            <Text style={styles.emptyStateTitle}>
              Your mindful journey starts here
            </Text>
            <Text style={styles.emptyStateDescription}>
              Log items you're tempted to buy, evaluate your needs, and track
              your spending intentionality over time.
            </Text>
          </View>
        ) : yearGroups.length ? (
          yearGroups.map((yearGroup) => {
            const isYearOpen = yearGroup.year === expandedYear;
            const yearItemCount = yearGroup.days.reduce(
              (count, day) => count + day.items.length,
              0,
            );

            return (
              <View key={yearGroup.year} style={styles.yearSection}>
                <Pressable
                  accessibilityLabel={`${yearGroup.year}, ${yearItemCount} ${yearItemCount === 1 ? 'item' : 'items'}`}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isYearOpen }}
                  onPress={() =>
                    setExpandedYear(isYearOpen ? null : yearGroup.year)
                  }
                  style={({ pressed }) => [
                    styles.yearHeader,
                    pressed && styles.yearHeaderPressed,
                  ]}
                >
                  <View style={styles.yearHeaderText}>
                    <Text style={styles.yearLabel}>{yearGroup.year}</Text>
                    <Text style={styles.yearCount}>
                      {yearItemCount}{' '}
                      {yearItemCount === 1 ? 'item' : 'items'}
                    </Text>
                  </View>
                  <Ionicons
                    color={colors.mutedText}
                    name={isYearOpen ? 'chevron-up' : 'chevron-down'}
                    size={16}
                  />
                </Pressable>
                {isYearOpen
                  ? (
                      <View style={styles.yearDetails}>
                        {yearGroup.days.map((group) => (
                          <View key={group.key} style={styles.dayCard}>
                            <View style={styles.dayHeader}>
                              <Text style={styles.dayLabel}>{group.label}</Text>
                              <View style={styles.itemCountBadge}>
                                <Text style={styles.itemCountText}>
                                  {group.items.length}{' '}
                                  {group.items.length === 1 ? 'item' : 'items'}
                                </Text>
                              </View>
                            </View>
                            <View style={styles.dayItems}>
                              {group.items.map((item, index) => (
                                <WishlistItemRow
                                  item={item}
                                  key={item.id}
                                  onLongPress={() => startSelection(item.id)}
                                  onPress={() => {
                                    if (isSelectionMode) {
                                      toggleSelection(item.id);
                                    }
                                  }}
                                  onToggleBought={(value) =>
                                    void updateItem(item.id, {
                                      is_bought: value,
                                    }).then(loadMindfulItems)
                                  }
                                  onToggleNeed={(value) =>
                                    void updateItem(item.id, {
                                      is_need: value,
                                    }).then(loadMindfulItems)
                                  }
                                  rowNumber={group.items.length - index}
                                  saving={savingIds.has(item.id)}
                                  selected={selectedIds.has(item.id)}
                                  selectionMode={isSelectionMode}
                                />
                              ))}
                            </View>
                          </View>
                        ))}
                      </View>
                    )
                  : null}
              </View>
            );
          })
        ) : (
          <Text style={styles.noItems}>No wishlist items yet.</Text>
        )}
        {error && items.length ? (
          <Text style={styles.error}>{error.message}</Text>
        ) : null}
        {loadingMore ? (
          <ActivityIndicator
            color={colors.mutedText}
            size="small"
            style={styles.refreshing}
          />
        ) : null}
        {loading && items.length ? (
          <ActivityIndicator color={colors.brand} style={styles.refreshing} />
        ) : null}
        </>
        ) : null}
      </ScrollView>
      {activeView === 'wishlist' && !isSelectionMode ? (
        <Pressable
          accessibilityLabel="Add wishlist item"
          accessibilityRole="button"
          onPress={() => setAddModalVisible(true)}
          style={[
            styles.fab,
            { bottom: navbarSafePadding + NAVBAR_HEIGHT + 16 },
          ]}
        >
          <Ionicons color={colors.backgroundPrimary} name="add" size={30} />
        </Pressable>
      ) : null}
      <AddWishlistItemModal
        onClose={() => setAddModalVisible(false)}
        onSave={async (input) => {
          await addItem(input);
          await loadMindfulItems();
          setSelectedYear(null);
          setSelectedMonth(null);
          setExpandedYear(currentYear);
        }}
        visible={addModalVisible}
      />
      <WishlistYearFilter
        onClose={() => setYearFilterVisible(false)}
        onClear={() => {
          setDraftYear(null);
          setDraftMonth(null);
          setMonthsWithItems([]);
          setMonthsLoading(false);
          setMonthsError(null);
        }}
        onApply={() => {
          clearSelection();
          setSelectedYear(draftYear);
          setSelectedMonth(draftMonth);
          setExpandedYear(draftYear ?? allYearGroups[0]?.year ?? null);
          setYearFilterVisible(false);
        }}
        onMonthChange={setDraftMonth}
        onYearChange={(year) => {
          setDraftYear(year);
          setDraftMonth(null);
          setMonthsWithItems([]);
          setMonthsLoading(year !== null);
          setMonthsError(null);
        }}
        selectedMonth={draftMonth}
        selectedYear={draftYear}
        visible={yearFilterVisible}
        years={availableYears}
        monthsWithItems={monthsWithItems}
        monthsLoading={monthsLoading}
        monthsError={monthsError}
      />
      <ConfirmationModal
        cancelText="Keep"
        confirmText="Delete"
        loading={bulkDeleting}
        message="Selected items will be permanently removed from your wishlist."
        onCancel={() => setDeleteConfirmationVisible(false)}
        onConfirm={() => void deleteSelectedItems()}
        title={
          selectedIds.size === 1
            ? 'Delete wishlist item?'
            : `Delete ${selectedIds.size} wishlist items?`
        }
        variant="destructive"
        visible={deleteConfirmationVisible}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: 150,
  },
  brandHeader: {
    alignItems: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectionBar: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  selectionCloseButton: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectionCount: {
    flex: 1,
    color: colors.mutedText,
    fontSize: 12,
    fontWeight: '600',
  },
  selectAllButton: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.neutralSurface,
    borderRadius: 10,
  },
  selectAllText: {
    color: colors.neutralIcon,
    fontSize: 12,
    fontWeight: '600',
  },
  bulkDeleteButton: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.brand,
    borderRadius: 10,
  },
  bulkDeleteButtonDisabled: {
    opacity: 0.45,
  },
  bulkDeleteButtonPressed: {
    opacity: 0.8,
  },
  bulkDeleteText: {
    color: colors.backgroundPrimary,
    fontSize: 12,
    fontWeight: '600',
  },
  title: {
    color: colors.text,
    fontSize: 23,
    fontWeight: '700',
  },
  segmentedControl: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
    marginBottom: spacing.md,
    padding: 4,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: 22,
  },
  segmentButton: {
    flex: 1,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
  },
  activeSegmentButton: {
    backgroundColor: '#7A2033',
  },
  segmentText: {
    color: colors.mutedText,
    fontSize: 13,
    fontWeight: '600',
  },
  activeSegmentText: {
    color: '#FFFFFF',
  },
  mindfulCard: {
    marginBottom: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.backgroundPrimary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  mindfulHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  mindfulHeading: {
    flex: 1,
  },
  mindfulTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  mindfulSubtitle: {
    marginTop: 3,
    color: colors.mutedText,
    fontSize: 12,
  },
  mindfulDetails: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  mindfulSectionTitle: {
    marginTop: spacing.xs,
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  mindfulRatioLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  mindfulUnboughtText: {
    color: colors.success,
    fontSize: 11,
    fontWeight: '600',
  },
  mindfulBoughtText: {
    color: colors.brand,
    fontSize: 11,
    fontWeight: '600',
  },
  mindfulRatioTrack: {
    height: 10,
    flexDirection: 'row',
    overflow: 'hidden',
    backgroundColor: colors.border,
    borderRadius: 5,
  },
  mindfulUnboughtBar: {
    height: '100%',
    backgroundColor: '#4A7C59',
  },
  mindfulBoughtBar: {
    height: '100%',
    backgroundColor: '#7A2033',
  },
  mindfulSplit: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  needPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    backgroundColor: colors.wishlistNeedSurface,
    borderRadius: 12,
  },
  needPillText: {
    color: '#4A7C59',
    fontSize: 12,
    fontWeight: '700',
  },
  wantPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    backgroundColor: colors.brandSurface,
    borderRadius: 12,
  },
  wantPillText: {
    color: colors.brand,
    fontSize: 12,
    fontWeight: '700',
  },
  yearSection: {
    marginBottom: spacing.sm,
    backgroundColor: colors.backgroundPrimary,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  yearHeader: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  yearHeaderPressed: {
    opacity: 0.88,
  },
  yearHeaderText: {
    flex: 1,
  },
  yearLabel: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  yearCount: {
    color: colors.mutedText,
    fontSize: 12,
    fontWeight: '500',
  },
  noItems: {
    paddingVertical: spacing.md,
    color: colors.mutedText,
    fontSize: 13,
    textAlign: 'center',
  },
  emptyStateCard: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xs,
    padding: spacing.lg,
    backgroundColor: colors.backgroundPrimary,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 14,
  },
  emptyStateTitle: {
    marginTop: spacing.md,
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  emptyStateDescription: {
    marginTop: spacing.xs,
    color: colors.mutedText,
    fontSize: 13,
    fontWeight: '400',
    lineHeight: 19,
    textAlign: 'center',
  },
  filterButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  activeFilterText: {
    color: colors.mutedText,
    fontSize: 12,
    fontWeight: '600',
  },
  clearFiltersButton: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  clearFiltersText: {
    color: colors.brand,
    fontSize: 12,
    fontWeight: '700',
  },
  loader: {
    marginTop: 80,
  },
  error: {
    color: colors.error,
    padding: spacing.md,
    backgroundColor: colors.errorSurface,
    borderRadius: 12,
  },
  dayCard: {
    marginHorizontal: spacing.sm,
    marginBottom: spacing.sm,
  },
  yearDetails: {
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  dayHeader: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  dayLabel: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  itemCountBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    backgroundColor: '#F2F2F7',
    borderRadius: 12,
  },
  itemCountText: {
    color: colors.mutedText,
    fontSize: 11,
    fontWeight: '600',
  },
  dayItems: {
    paddingHorizontal: spacing.md,
  },
  refreshing: {
    margin: spacing.md,
  },
  fab: {
    position: 'absolute',
    right: 24,
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand,
    borderRadius: 29,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 5,
    zIndex: 999,
  },
});
