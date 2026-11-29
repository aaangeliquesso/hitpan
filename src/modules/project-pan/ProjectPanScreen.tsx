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
import { BrandWordmark } from '../../shared/components/BrandWordmark';
import { ConfirmationModal } from '../../shared/components/ConfirmationModal';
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
import { getCurrentProgressPercentage } from './progress';
import type { VanityItem } from '../../types';

type StatusFilter = 'all' | 'in_progress' | 'finished';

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
];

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
      items.filter(
        (item) =>
          matchesCategoryFilters(
            item,
            selectedFilters.categories,
            customCategories,
          ) && matchesStatusFilter(item, selectedFilters.status),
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
    const activeItems = filteredItems.filter(
      (item) =>
        getCurrentProgressPercentage(item, item.progress_logs?.[0]) < 100,
    );
    const finishedItems = filteredItems.filter(
      (item) =>
        getCurrentProgressPercentage(item, item.progress_logs?.[0]) === 100,
    );

    return [
      ...(activeItems.length
        ? [{ title: 'In Progress', data: activeItems }]
        : []),
      ...(finishedItems.length
        ? [{ title: 'Finished', data: finishedItems }]
        : []),
    ];
  }, [filteredItems]);

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.brandHeader}>
        <BrandWordmark width={116} />
      </View>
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
            <View style={styles.titleRow}>
              <Text style={styles.title}>My Project Pan</Text>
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
        renderItem={({ item }) => (
          <ProductCard
            imageUrl={
              item.progress_logs?.[0]?.photo_url ?? item.image_url ?? undefined
            }
            item={item}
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
        )}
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
      {!isSelectionMode ? (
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
        onClose={() => setAddModalVisible(false)}
        onSave={saveProduct}
        visible={addModalVisible}
      />
      <ConfirmationModal
        cancelText="Keep"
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
    marginBottom: spacing.md,
  },
  title: {
    color: colors.text,
    fontSize: 23,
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
