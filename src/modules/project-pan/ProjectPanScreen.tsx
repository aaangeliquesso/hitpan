import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Alert,
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { ConfirmationModal } from '../../shared/components/ConfirmationModal';
import { PhotoViewerModal } from '../../shared/components/PhotoViewerModal';
import {
  getNavbarSafePadding,
  NAVBAR_HEIGHT,
} from '../../shared/ui/navigation';
import { colors, spacing } from '../../shared/ui/theme';
import { AddPanItemModal } from './components/AddPanItemModal';
import { ProductCard } from './components/ProductCard';
import { getCategoryGroup, PRODUCT_CATEGORIES } from './categories';
import { usePanItems } from './hooks/usePanItems';
import { createPanItem, deletePanItems } from './services/panService';
import {
  getCurrentProgressPercentage,
  isPanItemFinished,
} from './progress';
import { getActivePurchase, isPurchaseFinished } from './purchaseState';
import type { VanityItem } from '../../types';

type StatusFilter = 'all' | 'in_progress' | 'finished' | 'decluttered';
const activeView = 'products';

const INSIGHTS_YEAR = 2026;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

interface CategoryInsight {
  category: string;
  total: number;
  panned: number;
}

function getElapsedDays(
  start: string | null | undefined,
  end: string | null | undefined,
): number | null {
  if (!start || !end) return null;
  const startTime = Date.parse(start);
  const endTime = Date.parse(end);
  if (!Number.isFinite(startTime) || !Number.isFinite(endTime)) return null;
  const days = (endTime - startTime) / DAY_IN_MS;
  return days >= 0 ? days : null;
}

interface FilterState {
  categories: Set<string>;
  status: StatusFilter;
}

const STATUS_FILTER_OPTIONS: Array<{
  label: string;
  value: StatusFilter;
}> = [
  { label: 'All', value: 'all' },
  { label: 'In Progress', value: 'in_progress' },
  { label: 'Finished', value: 'finished' },
  { label: 'Decluttered', value: 'decluttered' },
];

function isDeclutteredItem(item: VanityItem): boolean {
  return (
    item.status === 'decluttered' ||
    Boolean(
      item.purchases?.some(
        (purchase) =>
          purchase.status === 'finished' &&
          Boolean(purchase.finishReason),
      ),
    )
  );
}

function matchesCategoryFilters(
  item: VanityItem,
  selectedCategories: Set<string>,
  customCategories: string[],
): boolean {
  if (selectedCategories.size === 0) return true;
  const group = getCategoryGroup(item.category);
  const groupName =
    group?.title ??
    (customCategories.includes(item.category)
      ? 'Custom Categories'
      : undefined);

  return (
    selectedCategories.has(item.category) ||
    (groupName !== undefined && selectedCategories.has(groupName))
  );
}

function matchesStatusFilter(
  item: VanityItem,
  status: StatusFilter,
): boolean {
  if (status === 'all') return true;

  if (status === 'decluttered') return isDeclutteredItem(item);

  if (item.purchases?.length) {
    const finished = isPurchaseFinished(item);
    if (status === 'finished') return finished && !isDeclutteredItem(item);
    return !finished && !isDeclutteredItem(item);
  }

  const progress = getCurrentProgressPercentage(item, item.progress_logs?.[0]);
  return status === 'finished' ? progress === 100 : progress < 100;
}

export default function ProjectPanScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const navbarSafePadding = getNavbarSafePadding(insets.bottom);
  const { items, loading, error, refresh, addItem, removeItems } = usePanItems();
  const hasFocusedProjectPan = useRef(false);
  const [selectedFilters, setSelectedFilters] = useState<FilterState>(() => ({
    categories: new Set(),
    status: 'all',
  }));
  const [draftFilters, setDraftFilters] = useState<FilterState>(() => ({
    categories: new Set(),
    status: 'all',
  }));
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [deleteConfirmationVisible, setDeleteConfirmationVisible] =
    useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [photoViewer, setPhotoViewer] = useState<{
    uri: string;
    caption: string;
  } | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (hasFocusedProjectPan.current) {
        void refresh();
      } else {
        hasFocusedProjectPan.current = true;
      }

      return () => {
        setIsSelectionMode(false);
        setSelectedIds(new Set());
        setDeleteConfirmationVisible(false);
      };
    }, [refresh]),
  );

  const customCategories = useMemo(() => {
    const predefinedCategories = new Set<string>(
      PRODUCT_CATEGORIES.flatMap((group) => [group.title, ...group.options]),
    );
    return [
      ...new Set(
        items
          .map((item) => item.category)
          .filter((category) => !predefinedCategories.has(category)),
      ),
    ].sort();
  }, [items]);
  const filterGroups = useMemo(
    () => [
      ...PRODUCT_CATEGORIES,
      ...(customCategories.length
        ? [{ title: 'Custom Categories', options: customCategories }]
        : []),
    ],
    [customCategories],
  );
  const filteredItems = useMemo(
    () =>
      items
        .filter(
          (item) =>
            matchesCategoryFilters(
              item,
              selectedFilters.categories,
              customCategories,
            ) && matchesStatusFilter(item, selectedFilters.status),
        )
        .slice()
        .sort(
          (left, right) =>
            Date.parse(right.created_at) - Date.parse(left.created_at),
        ),
    [customCategories, items, selectedFilters],
  );
  const draftFilteredCount = useMemo(
    () =>
      items.filter(
        (item) =>
          matchesCategoryFilters(
            item,
            draftFilters.categories,
            customCategories,
          ) && matchesStatusFilter(item, draftFilters.status),
      ).length,
    [customCategories, draftFilters, items],
  );
  const activeFilterCount =
    selectedFilters.categories.size +
    (selectedFilters.status === 'all' ? 0 : 1);
  const visibleIds = filteredItems.map((item) => item.id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));

  function openCategoryFilter() {
    setDraftFilters({
      categories: new Set(selectedFilters.categories),
      status: selectedFilters.status,
    });
    setFilterModalVisible(true);
  }

  function toggleDraftCategory(category: string) {
    setDraftFilters((current) => {
      const categories = new Set(current.categories);
      if (categories.has(category)) {
        categories.delete(category);
      } else {
        categories.add(category);
      }
      return { ...current, categories };
    });
  }

  function openDetails(item: VanityItem) {
    router.push({ pathname: '/product/[id]', params: { id: item.id } });
  }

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
      await deletePanItems(ids);
      removeItems(ids);
      setDeleteConfirmationVisible(false);
      clearSelection();
    } catch (cause) {
      Alert.alert(
        'Products not deleted',
        cause instanceof Error ? cause.message : 'Please try again.',
      );
    } finally {
      setBulkDeleting(false);
    }
  }

  async function saveProduct(input: Parameters<typeof createPanItem>[0]) {
    addItem(await createPanItem(input));
  }

  const productSections = useMemo(() => {
    const activeItems = filteredItems.filter((item) =>
      isDeclutteredItem(item)
        ? false
        : item.purchases?.length
          ? !isPurchaseFinished(item)
          : getCurrentProgressPercentage(item, item.progress_logs?.[0]) < 100,
    );
    const finishedItems = filteredItems.filter((item) =>
      isDeclutteredItem(item)
        ? false
        : item.purchases?.length
          ? isPurchaseFinished(item)
          : getCurrentProgressPercentage(item, item.progress_logs?.[0]) === 100,
    );
    const declutteredItems = filteredItems.filter(isDeclutteredItem);

    return [
      ...(activeItems.length
        ? [{ title: 'In Progress', data: activeItems }]
        : []),
      ...(finishedItems.length
        ? [{ title: 'Finished', data: finishedItems }]
        : []),
      ...(declutteredItems.length
        ? [{ title: 'Decluttered', data: declutteredItems }]
        : []),
    ];
  }, [filteredItems]);
  const insights = useMemo(() => {
    const records = items.filter((item) => {
      const acquiredTime = Date.parse(item.acquired_on);
      return (
        Number.isFinite(acquiredTime) &&
        new Date(acquiredTime).getUTCFullYear() === INSIGHTS_YEAR
      );
    });
    const finished = records.filter(isPanItemFinished);
    const activeCount = records.filter(
      (item) => item.status !== 'decluttered' && !isPanItemFinished(item),
    ).length;
    const ratings = finished
      .map((item) => item.rating)
      .filter(
        (rating): rating is number =>
          typeof rating === 'number' &&
          Number.isFinite(rating) &&
          rating >= 1 &&
          rating <= 5,
      );
    const categoryMap = new Map<string, CategoryInsight>();
    for (const item of records) {
      const category = item.category || 'Uncategorized';
      const summary = categoryMap.get(category) ?? {
        category,
        total: 0,
        panned: 0,
      };
      summary.total += 1;
      if (isPanItemFinished(item)) summary.panned += 1;
      categoryMap.set(category, summary);
    }
    const durations = finished
      .map((item) => {
        const latestProgressDate = item.progress_logs?.[0]?.logged_at;
        const completionDate =
          latestProgressDate && Number.isFinite(Date.parse(latestProgressDate))
            ? latestProgressDate
            : item.updated_at;
        return getElapsedDays(item.acquired_on, completionDate);
      })
      .filter((days): days is number => days !== null);
    const categories = [...categoryMap.values()].sort(
      (left, right) =>
        right.total - left.total ||
        right.panned - left.panned ||
        left.category.localeCompare(right.category),
    );
    return {
      total: records.length,
      panned: finished.length,
      activeCount,
      completionPercentage: records.length
        ? Math.round((finished.length / records.length) * 100)
        : 0,
      holyGrails: ratings.filter((rating) => rating >= 4).length,
      wontRebuy: ratings.filter((rating) => rating <= 3).length,
      categories,
      averageDaysToPan: durations.length
        ? Math.round(
            durations.reduce((sum, days) => sum + days, 0) / durations.length,
          )
        : null,
    };
  }, [items]);

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.brandHeader}>
        <Text style={styles.wordmark}>hitpan</Text>
        <Pressable
          accessibilityLabel="Filter products by category"
          accessibilityRole="button"
          onPress={() => {
            clearSelection();
            openCategoryFilter();
          }}
          style={styles.filterButton}
        >
          <Ionicons
            color={colors.neutralIcon}
            name="options-outline"
            size={20}
          />
        </Pressable>
      </View>
      {activeView === 'products' ? (
      <SectionList
        contentContainerStyle={styles.content}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          !loading && !error ? (
            <View style={styles.empty}>
              <Ionicons
                color={colors.mutedText}
                name="book-outline"
                size={32}
              />
              <Text style={styles.emptyTitle}>
                Your project pan starts here
              </Text>
              <Text style={styles.emptyText}>
                Add a product you own and track its progress over time.
              </Text>
            </View>
          ) : undefined
        }
        ListFooterComponent={
          <>
            {loading && items.length > 0 && !error ? (
              <ActivityIndicator
                color={colors.brand}
                style={styles.refreshing}
              />
            ) : null}
          </>
        }
        ListHeaderComponent={
          <>
            {isSelectionMode ? (
              <View style={styles.selectionBar}>
                <Pressable
                  accessibilityLabel="Exit selection mode"
                  accessibilityRole="button"
                  onPress={clearSelection}
                  style={styles.selectionCloseButton}
                >
                  <Ionicons color={colors.neutralIcon} name="close" size={22} />
                </Pressable>
                <Text style={styles.selectionCount}>
                  {selectedIds.size} selected
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={toggleSelectAll}
                  style={styles.selectAllButton}
                >
                  <Text style={styles.selectAllText}>
                    {allVisibleSelected ? 'Deselect All' : 'Select All'}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityLabel="Delete selected products"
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
                  <Ionicons color="#FFFFFF" name="trash-outline" size={18} />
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
                    setSelectedFilters({
                      categories: new Set(),
                      status: 'all',
                    });
                  }}
                  style={styles.clearFiltersButton}
                >
                  <Text style={styles.clearFiltersText}>Clear all</Text>
                </Pressable>
              </View>
            ) : null}
            {loading && items.length === 0 ? (
              <ActivityIndicator
                color={colors.brand}
                style={styles.loader}
              />
            ) : null}
            {error ? <Text style={styles.error}>{error.message}</Text> : null}
          </>
        }
        refreshControl={
          <RefreshControl
            onRefresh={() => void refresh()}
            refreshing={loading}
            tintColor={colors.brand}
          />
        }
        renderItem={({ item }) => {
          const activePurchase = getActivePurchase(item);
          const activePurchaseLogs = item.progress_logs?.filter((log) =>
            activePurchase?.id === 'purchase-1'
              ? log.purchase_id == null || log.purchase_id === 'purchase-1'
              : log.purchase_id === activePurchase?.id,
          );
          return (
            <View key={item.id}>
              <ProductCard
                imageUrl={
                  activePurchaseLogs?.[0]?.photo_url ??
                  item.progress_logs?.[0]?.photo_url ??
                  item.image_url ??
                  undefined
                }
                item={item}
                onPhotoPress={(uri) =>
                  setPhotoViewer({ uri, caption: item.name })
                }
                onLongPress={() => startSelection(item.id)}
                onPress={() => {
                  if (isSelectionMode) {
                    toggleSelection(item.id);
                  } else {
                    openDetails(item);
                  }
                }}
                selected={selectedIds.has(item.id)}
                selectionMode={isSelectionMode}
              />
            </View>
          );
        }}
        renderSectionHeader={({ section }) => (
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>{section.title}</Text>
            <View style={styles.dividerLine} />
          </View>
        )}
        sections={error ? [] : productSections}
        stickySectionHeadersEnabled={false}
      />
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.insightsContent,
            { paddingBottom: navbarSafePadding + NAVBAR_HEIGHT + spacing.lg },
          ]}
          refreshControl={
            <RefreshControl
              onRefresh={() => void refresh()}
              refreshing={loading}
              tintColor={colors.brand}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          {loading && items.length === 0 ? (
            <ActivityIndicator color={colors.brand} style={styles.loader} />
          ) : null}
          {error ? <Text style={styles.error}>{error.message}</Text> : null}
          <View style={styles.insightCard}>
            <Text style={styles.insightTitle}>
              {INSIGHTS_YEAR} Pan Completion Rate
            </Text>
            <View style={styles.completionSummary}>
              <View>
                <Text style={styles.completionCount}>
                  {insights.panned} of {insights.total} panned
                </Text>
                <Text style={styles.insightCaption}>
                  {insights.activeCount} active in rotation
                </Text>
              </View>
              <Text style={styles.completionPercentage}>
                {insights.completionPercentage}%
              </Text>
            </View>
            <View
              accessibilityLabel={`${insights.panned} of ${insights.total} products panned`}
              accessibilityRole="progressbar"
              style={styles.completionTrack}
            >
              {insights.total > 0 ? (
                <>
                  <View
                    style={[
                      styles.completedBar,
                      {
                        width: `${(insights.panned / insights.total) * 100}%`,
                      },
                    ]}
                  />
                  <View
                    style={[
                      styles.activeBar,
                      {
                        width: `${(insights.activeCount / insights.total) * 100}%`,
                      },
                    ]}
                  />
                </>
              ) : null}
            </View>
          </View>

          <View style={styles.insightCard}>
            <Text style={styles.insightTitle}>
              Repurchase Verdict (Star Rating Split)
            </Text>
            <View style={styles.verdictPills}>
              <View style={styles.holyGrailPill}>
                <Text style={styles.holyGrailCount}>
                  {insights.holyGrails}
                </Text>
                <Text style={styles.holyGrailLabel}>
                  Holy Grails · 4–5 ★
                </Text>
              </View>
              <View style={styles.wontRebuyPill}>
                <Text style={styles.wontRebuyCount}>{insights.wontRebuy}</Text>
                <Text style={styles.wontRebuyLabel}>
                  Won't Rebuy · 1–3 ★
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.insightCard}>
            <Text style={styles.insightTitle}>Category Progress</Text>
            {insights.categories.length ? (
              insights.categories.map((category) => (
                <View key={category.category} style={styles.categoryInsight}>
                  <View style={styles.categoryInsightHeader}>
                    <Text style={styles.categoryInsightName}>
                      {category.category}
                    </Text>
                    <Text style={styles.categoryInsightCount}>
                      {category.panned} / {category.total} panned
                    </Text>
                  </View>
                  <View
                    accessibilityLabel={`${category.category}: ${category.panned} of ${category.total} panned`}
                    accessibilityRole="progressbar"
                    style={styles.categoryTrack}
                  >
                    <View
                      style={[
                        styles.completedBar,
                        {
                          width: `${
                            category.total
                              ? (category.panned / category.total) * 100
                              : 0
                          }%`,
                        },
                      ]}
                    />
                  </View>
                </View>
              ))
            ) : (
              <Text style={styles.insightCaption}>
                No 2026 products to group by category yet.
              </Text>
            )}
          </View>

          <View style={styles.insightCard}>
            <Text style={styles.insightTitle}>Average Time to Hit Pan</Text>
            <View style={styles.averageTime}>
              <Ionicons
                color={colors.brand}
                name="time-outline"
                size={22}
              />
              <Text style={styles.averageTimeValue}>
                {insights.averageDaysToPan === null
                  ? '—'
                  : `${insights.averageDaysToPan} days`}
              </Text>
            </View>
            <Text style={styles.insightCaption}>
              From purchase or start date to completion
            </Text>
          </View>
        </ScrollView>
      )}
      {activeView === 'products' && !isSelectionMode ? (
        <Pressable
          accessibilityLabel="Add product"
          accessibilityRole="button"
          onPress={() => setAddModalVisible(true)}
          style={({ pressed }) => [
            styles.fab,
            { bottom: navbarSafePadding + NAVBAR_HEIGHT + 16 },
            pressed && styles.fabPressed,
          ]}
        >
          <Ionicons color={colors.backgroundPrimary} name="add" size={30} />
        </Pressable>
      ) : null}
      <Modal
        animationType="slide"
        onRequestClose={() => setFilterModalVisible(false)}
        statusBarTranslucent
        transparent
        visible={filterModalVisible}
      >
        <View style={styles.filterOverlay}>
          <SafeAreaView edges={['bottom']} style={styles.filterSheet}>
            <View style={styles.filterHeader}>
              <View>
                <Text style={styles.filterTitle}>Filter your pan</Text>
                <Text style={styles.filterSubtitle}>
                  Choose progress status and product categories.
                </Text>
              </View>
              <Pressable
                accessibilityLabel="Close category filters"
                accessibilityRole="button"
                onPress={() => setFilterModalVisible(false)}
                style={styles.filterCloseButton}
              >
                <Ionicons color={colors.neutralIcon} name="close" size={22} />
              </Pressable>
            </View>
            <ScrollView
              contentContainerStyle={styles.filterList}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.filterGroup}>
                <Text style={styles.filterGroupTitle}>Status</Text>
                <View style={styles.filterOptions}>
                  {STATUS_FILTER_OPTIONS.map((option) => {
                    const selected = draftFilters.status === option.value;
                    return (
                      <Pressable
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        key={option.value}
                        onPress={() =>
                          setDraftFilters((current) => ({
                            ...current,
                            status: option.value,
                          }))
                        }
                        style={[
                          styles.filterOption,
                          selected && styles.selectedStatusOption,
                        ]}
                      >
                        <Text
                          style={[
                            styles.filterOptionText,
                            selected && styles.selectedStatusOptionText,
                          ]}
                        >
                          {option.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
              {filterGroups.map((group) => {
                const groupSelected = draftFilters.categories.has(group.title);
                return (
                  <View key={group.title} style={styles.filterGroup}>
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: groupSelected }}
                      onPress={() => toggleDraftCategory(group.title)}
                      style={styles.filterGroupHeader}
                    >
                      <View style={styles.filterGroupHeading}>
                        <Text style={styles.filterGroupTitle}>
                          {group.title}
                        </Text>
                        <Text style={styles.filterGroupCount}>
                          {group.options.length}
                        </Text>
                      </View>
                      <Ionicons
                        color={
                          groupSelected ? colors.brand : colors.mutedText
                        }
                        name={
                          groupSelected
                            ? 'checkbox'
                            : 'square-outline'
                        }
                        size={21}
                      />
                    </Pressable>
                    <View style={styles.filterOptions}>
                      {group.options.map((category) => {
                        const checked =
                          draftFilters.categories.has(category);
                        return (
                          <Pressable
                            accessibilityRole="checkbox"
                            accessibilityState={{ checked }}
                            key={category}
                            onPress={() => toggleDraftCategory(category)}
                            style={[
                              styles.filterOption,
                              checked && styles.selectedFilterOption,
                            ]}
                          >
                            <Text
                              style={[
                                styles.filterOptionText,
                                checked && styles.selectedFilterOptionText,
                              ]}
                            >
                              {category}
                            </Text>
                            {checked ? (
                              <Ionicons
                                color={colors.brand}
                                name="checkmark"
                                size={15}
                              />
                            ) : null}
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                );
              })}
            </ScrollView>
            <View style={styles.filterActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  setDraftFilters({ categories: new Set(), status: 'all' })
                }
                style={[styles.filterAction, styles.resetFilterAction]}
              >
                <Text style={styles.resetFilterText}>Clear</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  clearSelection();
                  setSelectedFilters(draftFilters);
                  setFilterModalVisible(false);
                }}
                style={[styles.filterAction, styles.applyFilterAction]}
              >
                <Text style={styles.applyFilterText}>
                  Show {draftFilteredCount} products
                </Text>
              </Pressable>
            </View>
          </SafeAreaView>
        </View>
      </Modal>
      <AddPanItemModal
        customCategories={customCategories}
        onClose={() => setAddModalVisible(false)}
        onSave={saveProduct}
        visible={addModalVisible}
      />
      <ConfirmationModal
        confirmText="Delete"
        loading={bulkDeleting}
        message="Selected items will be permanently removed from your Project Pan."
        onCancel={() => setDeleteConfirmationVisible(false)}
        onConfirm={() => void deleteSelectedItems()}
        title={
          selectedIds.size === 1
            ? 'Delete product?'
            : `Delete ${selectedIds.size} products?`
        }
        variant="destructive"
        visible={deleteConfirmationVisible}
      />
      <PhotoViewerModal
        caption={photoViewer?.caption}
        onClose={() => setPhotoViewer(null)}
        uri={photoViewer?.uri}
        visible={Boolean(photoViewer)}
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    marginTop: spacing.sm,
    marginBottom: 0,
  },
  wordmark: {
    color: '#7A2033',
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  segmentedControl: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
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
  insightsContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.lg,
    gap: spacing.md,
  },
  insightCard: {
    padding: spacing.md,
    backgroundColor: colors.backgroundPrimary,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 16,
    gap: spacing.sm,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  insightTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  completionSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  completionCount: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  completionPercentage: {
    color: colors.success,
    fontSize: 27,
    fontWeight: '700',
  },
  insightCaption: {
    color: colors.mutedText,
    fontSize: 12,
    lineHeight: 17,
  },
  completionTrack: {
    height: 11,
    flexDirection: 'row',
    overflow: 'hidden',
    backgroundColor: colors.backgroundSecondary,
    borderRadius: 6,
  },
  completedBar: {
    height: '100%',
    backgroundColor: '#4A7C59',
  },
  activeBar: {
    height: '100%',
    backgroundColor: '#7A2033',
  },
  verdictPills: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  holyGrailPill: {
    flex: 1,
    alignItems: 'center',
    padding: spacing.sm,
    backgroundColor: colors.wishlistNeedSurface,
    borderRadius: 13,
  },
  holyGrailCount: {
    color: '#4A7C59',
    fontSize: 20,
    fontWeight: '700',
  },
  holyGrailLabel: {
    color: '#4A7C59',
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  wontRebuyPill: {
    flex: 1,
    alignItems: 'center',
    padding: spacing.sm,
    backgroundColor: colors.brandSurface,
    borderRadius: 13,
  },
  wontRebuyCount: {
    color: colors.brand,
    fontSize: 20,
    fontWeight: '700',
  },
  wontRebuyLabel: {
    color: colors.brand,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  categoryInsight: {
    gap: spacing.xs,
  },
  categoryInsightHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  categoryInsightName: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 12,
    fontWeight: '600',
  },
  categoryInsightCount: {
    color: colors.mutedText,
    fontSize: 11,
  },
  categoryTrack: {
    height: 8,
    overflow: 'hidden',
    backgroundColor: colors.backgroundSecondary,
    borderRadius: 4,
  },
  averageTime: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  averageTimeValue: {
    color: colors.brand,
    fontSize: 22,
    fontWeight: '700',
  },
  selectionBar: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  selectionCloseButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectionCount: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  selectAllButton: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  selectAllText: {
    color: colors.textSecondary,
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
    backgroundColor: '#7A2033',
    borderRadius: 10,
  },
  bulkDeleteButtonDisabled: {
    opacity: 0.45,
  },
  bulkDeleteButtonPressed: {
    opacity: 0.8,
  },
  bulkDeleteText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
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
    alignSelf: 'flex-start',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  activeFilterText: {
    color: colors.brand,
    fontSize: 11,
    fontWeight: '600',
  },
  clearFiltersButton: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    backgroundColor: colors.neutralSurface,
    borderRadius: 12,
  },
  clearFiltersText: {
    color: colors.neutralIcon,
    fontSize: 11,
    fontWeight: '600',
  },
  filterOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(18, 18, 18, 0.45)',
  },
  filterSheet: {
    maxHeight: '84%',
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.backgroundPrimary,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
  filterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  filterTitle: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
  },
  filterSubtitle: {
    color: colors.mutedText,
    fontSize: 12,
    marginTop: 3,
  },
  filterCloseButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
    backgroundColor: colors.backgroundSecondary,
  },
  filterList: {
    paddingBottom: spacing.md,
  },
  filterGroup: {
    paddingVertical: spacing.sm,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
  },
  filterGroupHeader: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  filterGroupHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  filterGroupTitle: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  filterGroupCount: {
    minWidth: 20,
    paddingHorizontal: 5,
    paddingVertical: 2,
    overflow: 'hidden',
    color: colors.mutedText,
    backgroundColor: colors.backgroundSecondary,
    borderRadius: 8,
    fontSize: 10,
    textAlign: 'center',
  },
  filterOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  filterOption: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: colors.warmWhite,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 17,
  },
  selectedFilterOption: {
    backgroundColor: colors.brandSurface,
    borderColor: colors.brand,
  },
  filterOptionText: {
    color: colors.mutedText,
    fontSize: 11,
  },
  selectedStatusOption: {
    backgroundColor: colors.brand,
    borderColor: colors.brand,
  },
  selectedStatusOptionText: {
    color: colors.backgroundPrimary,
    fontWeight: '600',
  },
  selectedFilterOptionText: {
    color: colors.brand,
    fontWeight: '600',
  },
  filterActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    backgroundColor: colors.backgroundPrimary,
  },
  filterAction: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
  },
  resetFilterAction: {
    width: 84,
    backgroundColor: colors.neutralSurface,
  },
  resetFilterText: {
    color: colors.neutralIcon,
    fontSize: 13,
    fontWeight: '600',
  },
  applyFilterAction: {
    flex: 1,
    backgroundColor: colors.brand,
  },
  applyFilterText: {
    color: colors.backgroundPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: spacing.sm,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    marginHorizontal: spacing.sm,
    color: colors.mutedText,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.4,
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
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.xs,
    padding: spacing.lg,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
  },
  emptyTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
    marginTop: spacing.md,
    textAlign: 'center',
  },
  emptyText: {
    color: colors.mutedText,
    fontSize: 13,
    fontWeight: '400',
    lineHeight: 19,
    marginTop: spacing.xs,
    textAlign: 'center',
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
  fabPressed: {
    opacity: 0.8,
    transform: [{ scale: 0.96 }],
  },
});
