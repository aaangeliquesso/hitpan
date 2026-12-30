import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ConfirmationModal } from '../../src/shared/components/ConfirmationModal';
import { PhotoViewerModal } from '../../src/shared/components/PhotoViewerModal';
import { RemoteImage } from '../../src/shared/components/RemoteImage';
import {
  StarRating,
  StarRatingInput,
} from '../../src/shared/components/StarRating';
import { colors, spacing } from '../../src/shared/ui/theme';
import { ProgressBar } from '../../src/modules/project-pan/components/ProgressBar';
import { ProgressLogCard } from '../../src/modules/project-pan/components/ProgressLogCard';
import { LogProgressModal } from '../../src/modules/project-pan/components/LogProgressModal';
import { EditProgressModal } from '../../src/modules/project-pan/components/EditProgressModal';
import { CompletionCelebrationModal } from '../../src/modules/project-pan/components/CompletionCelebrationModal';
import {
  deletePanItem,
  getPanItemById,
  updatePanItem,
  updatePanItemPurchases,
  updatePanItemRating,
} from '../../src/modules/project-pan/services/panService';
import {
  createProgressLog,
  deleteProgressLog,
  updateProgressLogPercentage,
} from '../../src/modules/project-pan/services/progressLogService';
import {
  getProgressTextColor,
} from '../../src/modules/project-pan/progress';
import { useProgressLogs } from '../../src/modules/project-pan/hooks/useProgressLogs';
import type { ProgressLog, VanityItem } from '../../src/types';
import { AddPanItemModal } from '../../src/modules/project-pan/components/AddPanItemModal';
import { AddPurchaseModal } from '../../src/modules/project-pan/components/AddPurchaseModal';
import { formatPartialDate } from '../../src/shared/utils/partialDate';
import type { PurchaseEntry } from '../../src/types';

export default function ProductDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [item, setItem] = useState<VanityItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteConfirmationVisible, setDeleteConfirmationVisible] =
    useState(false);
  const [editVisible, setEditVisible] = useState(false);
  const [logProgressVisible, setLogProgressVisible] = useState(false);
  const [completionCelebrationVisible, setCompletionCelebrationVisible] =
    useState(false);
  const [progressLogToEdit, setProgressLogToEdit] =
    useState<ProgressLog | null>(null);
  const [ratingModalVisible, setRatingModalVisible] = useState(false);
  const [draftRating, setDraftRating] = useState(0);
  const [savingRating, setSavingRating] = useState(false);
  const [photoViewerVisible, setPhotoViewerVisible] = useState(false);
  const [addPurchaseVisible, setAddPurchaseVisible] = useState(false);
  const [finishProgressVisible, setFinishProgressVisible] = useState(false);
  const [finishReason, setFinishReason] = useState<
    'giveaway' | 'trash'
  >('giveaway');
  const [finishNote, setFinishNote] = useState('');
  const [savingFinish, setSavingFinish] = useState(false);
  const [selectedPurchaseId, setSelectedPurchaseId] = useState('purchase-1');
  const {
    logs,
    loading: logsLoading,
    error: logsError,
    refresh: refreshLogs,
  } = useProgressLogs(id);
  const purchases = item?.purchases?.length
    ? item.purchases
    : item
      ? [{
          id: 'purchase-1',
          purchaseNumber: 1,
          isGift: item.acquisition_type === 'gifted',
          price: item.acquisition_type === 'bought' ? item.price ?? null : null,
          date: {
            year: item.date_year ?? Number(item.acquired_on.slice(0, 4)),
            ...(item.date_month ? { month: item.date_month } : {}),
            ...(item.date_day ? { day: item.date_day } : {}),
          },
          status: item.status === 'finished' ? 'finished' : 'in_progress',
          progress: item.status === 'finished' ? 100 : item.current_progress ?? 0,
          progressLogs: [],
        } satisfies PurchaseEntry]
      : [];
  const selectedPurchase =
    purchases.find((purchase) => purchase.id === selectedPurchaseId) ??
    purchases[0];
  const selectedLogs = logs.filter((log) =>
    selectedPurchase?.id === 'purchase-1'
      ? !log.purchase_id || log.purchase_id === 'purchase-1'
      : log.purchase_id === selectedPurchase?.id,
  );
  const progressPercentage =
    selectedLogs[0]?.progress_percentage ??
    selectedPurchase?.progress ??
    (selectedPurchase?.status === 'finished' ? 100 : 0);
  const isProductFinished = selectedPurchase?.status === 'finished';
  const isNaturallyFinished =
    isProductFinished &&
    progressPercentage === 100 &&
    !selectedPurchase?.finishReason;
  const finishReasonLabel =
    selectedPurchase?.finishReason === 'giveaway'
      ? 'Product given away'
      : selectedPurchase?.finishReason === 'trash'
        ? 'Product thrown away'
        : null;
  const finishedAtLabel = selectedPurchase?.finishedAt
    ? new Date(selectedPurchase.finishedAt).toLocaleDateString(undefined, {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    : null;
  const productImageUrl =
    selectedLogs[0]?.photo_url ?? item?.image_url ?? undefined;

  function utcDateFromPartialDate(purchase?: PurchaseEntry) {
    if (!purchase) return null;
    const month = purchase.date.month ?? 1;
    const day = purchase.date.day ?? 1;
    return Date.UTC(purchase.date.year, month - 1, day);
  }

  const purchaseStartTimestamp = utcDateFromPartialDate(selectedPurchase);
  const completionTimestamp = selectedLogs[0]?.logged_at
    ? Date.parse(selectedLogs[0].logged_at)
    : Date.now();
  const isApproximateDays = Boolean(
    selectedPurchase &&
      (!selectedPurchase.date.month || !selectedPurchase.date.day),
  );
  const daysToFinish =
    purchaseStartTimestamp !== null &&
    Number.isFinite(completionTimestamp)
      ? Math.max(
          0,
          Math.floor(
            (completionTimestamp - purchaseStartTimestamp) /
              (24 * 60 * 60 * 1000),
          ),
        )
      : null;

  const purchasedCount = purchases.length;
  const giftedCount = purchases.filter((purchase) => purchase.isGift).length;
  const boughtTotal = purchases.reduce(
    (total, purchase) =>
      purchase.isGift ? total : total + (purchase.price ?? 0),
    0,
  );
  const ownershipSummary =
    giftedCount === purchasedCount
      ? `Owned ${purchasedCount}x · All gifted`
      : giftedCount === 0
        ? `Owned ${purchasedCount}x · ₱${boughtTotal.toLocaleString()} total`
        : `Owned ${purchasedCount}x (${giftedCount} gifted) · ₱${boughtTotal.toLocaleString()} total`;

  function purchasePillLabel(purchase: PurchaseEntry) {
    const purchaseLogs = logs.filter((log) =>
      purchase.id === 'purchase-1'
        ? !log.purchase_id || log.purchase_id === 'purchase-1'
        : log.purchase_id === purchase.id,
    );
    const percentage =
      purchaseLogs[0]?.progress_percentage ??
      (purchase.status === 'finished' ? 100 : 0);
    return purchase.status === 'finished'
      ? `#${purchase.purchaseNumber}`
      : `#${purchase.purchaseNumber} · ${percentage}%`;
  }

  function openFinishProgress() {
    setFinishReason('giveaway');
    setFinishNote('');
    setFinishProgressVisible(true);
  }

  async function saveFinishedProgress() {
    if (!item || !selectedPurchase || savingFinish) return;

    setSavingFinish(true);
    try {
      const purchaseId = selectedPurchase.id;
      const nextProgress = progressPercentage;
      const finishedAt = new Date().toISOString();

      const updatedPurchases = purchases.map((purchase) =>
        purchase.id === purchaseId
          ? {
              ...purchase,
              status: 'finished' as const,
              progress: nextProgress,
              finishReason,
              finishNote: finishNote.trim() || null,
              finishedAt,
            }
          : purchase,
      );

      const updatedItem = await updatePanItemPurchases(
        item.id,
        updatedPurchases,
      );
      setItem(
        updatedItem.purchases
          ? updatedItem
          : { ...updatedItem, purchases: updatedPurchases },
      );
      await refreshLogs();
      setFinishProgressVisible(false);
    } catch (cause) {
      Alert.alert(
        'Progress not finished',
        cause instanceof Error ? cause.message : 'Please try again.',
      );
    } finally {
      setSavingFinish(false);
    }
  }

  const loadItem = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const loadedItem = await getPanItemById(id);
      setItem(loadedItem);
      const loadedPurchases = loadedItem.purchases ?? [];
      const latestLoadedPurchase =
        [...loadedPurchases].sort(
          (left, right) => right.purchaseNumber - left.purchaseNumber,
        )[0];
      setSelectedPurchaseId(latestLoadedPurchase?.id ?? 'purchase-1');
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Unable to load this product.',
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadItem();
  }, [loadItem]);

  function openRatingModal() {
    if (!item || savingRating) return;
    setDraftRating(item.rating ?? 0);
    setRatingModalVisible(true);
  }

  function closeRatingModal() {
    if (savingRating) return;
    setRatingModalVisible(false);
  }

  async function saveRating() {
    if (!item || savingRating) return;

    setSavingRating(true);
    try {
      await updatePanItemRating(item.id, draftRating);
      setItem({ ...item, rating: draftRating });
      setRatingModalVisible(false);
    } catch (cause) {
      Alert.alert(
        'Rating not saved',
        cause instanceof Error ? cause.message : 'Please try again.',
      );
    } finally {
      setSavingRating(false);
    }
  }

  function confirmDelete() {
    if (!item || deleting) return;
    setDeleteConfirmationVisible(true);
  }

  async function handleDelete() {
    if (!item || deleting) return;

    setDeleting(true);
    try {
      await deletePanItem(item.id);
      router.back();
    } catch (cause) {
      Alert.alert(
        'Product not deleted',
        cause instanceof Error ? cause.message : 'Please try again.',
      );
    } finally {
      setDeleting(false);
    }
  }

  async function saveProgress(
    input: Parameters<typeof createProgressLog>[0],
  ) {
    const createdLog = await createProgressLog({
      ...input,
      purchaseId: selectedPurchase?.id ?? 'purchase-1',
    });
    await refreshLogs();
    if (item) {
      const purchaseId = selectedPurchase?.id ?? 'purchase-1';
      const updatedPurchases = purchases.map((purchase) =>
        purchase.id === purchaseId
          ? {
              ...purchase,
              progress: input.progressPercentage,
              status:
                input.progressPercentage >= 100
                  ? ('finished' as const)
                  : ('in_progress' as const),
              progressLogs: [...(purchase.progressLogs ?? []), createdLog],
            }
          : purchase,
      );
      const updatedItem = await updatePanItemPurchases(item.id, updatedPurchases);
      setItem(updatedItem.purchases ? updatedItem : { ...updatedItem, purchases: updatedPurchases });
    }
  }

  async function saveProgressCorrection(progressPercentage: number) {
    if (!progressLogToEdit) {
      throw new Error('The progress entry could not be found.');
    }

    await updateProgressLogPercentage(
      progressLogToEdit.id,
      progressLogToEdit.vanity_item_id,
      progressPercentage,
    );
    await refreshLogs();
    if (item) {
      const purchaseId = selectedPurchase?.id ?? 'purchase-1';
      const updatedPurchases = purchases.map((purchase) =>
        purchase.id === purchaseId
          ? {
              ...purchase,
              progress: progressPercentage,
              status:
                progressPercentage >= 100
                  ? ('finished' as const)
                  : ('in_progress' as const),
            }
          : purchase,
      );
      const updatedItem = await updatePanItemPurchases(
        item.id,
        updatedPurchases,
      );
      setItem(
        updatedItem.purchases
          ? updatedItem
          : { ...updatedItem, purchases: updatedPurchases },
      );
    }
  }

  async function handleDeleteProgressLog(log: ProgressLog) {
    await deleteProgressLog(log.id, log.vanity_item_id);
    await refreshLogs();
  }

  async function saveProductChanges(
    input: Parameters<typeof updatePanItem>[1],
  ) {
    if (!item) {
      throw new Error('This product could not be found.');
    }

    const updatedItem = await updatePanItem(item.id, input);
    setItem(updatedItem);
  }

  async function saveAnotherPurchase(purchaseInput: {
    isGift: boolean;
    price: number | null;
    date: { year: number; month?: number; day?: number };
  }) {
    if (!item) return;
    const nextNumber = purchases.reduce(
      (maximum, purchase) => Math.max(maximum, purchase.purchaseNumber),
      0,
    ) + 1;
    const purchase: PurchaseEntry = {
      id: `purchase-${Date.now()}`,
      purchaseNumber: nextNumber,
      isGift: purchaseInput.isGift,
      price: purchaseInput.isGift ? null : purchaseInput.price,
      date: purchaseInput.date,
      status: 'in_progress',
      progress: 0,
      progressLogs: [],
    };
    const updatedPurchases = [...purchases, purchase];
    const updatedItem = await updatePanItemPurchases(item.id, updatedPurchases);
    const syncedItem = updatedItem.purchases
      ? updatedItem
      : { ...updatedItem, purchases: updatedPurchases };
    setItem({
      ...syncedItem,
      status: purchase.status === 'finished' ? 'finished' : 'active',
      current_progress: purchase.progress ?? 0,
    });
    setSelectedPurchaseId(purchase.id);
    setAddPurchaseVisible(false);
  }

  return (
    <>
      <SafeAreaView edges={['top']} style={styles.screen}>
        <View style={styles.header}>
          <Pressable
            accessibilityLabel="Go back"
            accessibilityRole="button"
            hitSlop={10}
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <Ionicons color={colors.neutralIcon} name="arrow-back" size={22} />
          </Pressable>
        </View>
        {loading ? (
          <ActivityIndicator color={colors.neutralIcon} style={styles.loader} />
        ) : error ? (
          <Text style={styles.error}>{error}</Text>
        ) : item ? (
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.productCard}>
              <View style={styles.cardIconActions}>
                <Pressable
                  accessibilityLabel="Edit product"
                  accessibilityRole="button"
                  onPress={() => setEditVisible(true)}
                  style={({ pressed }) => [
                    styles.cardIconButton,
                    pressed && styles.productActionPressed,
                  ]}
                >
                  <Ionicons color="#374151" name="create-outline" size={17} />
                </Pressable>
                <Pressable
                  accessibilityLabel="Delete product"
                  accessibilityRole="button"
                  disabled={deleting}
                  onPress={confirmDelete}
                  style={({ pressed }) => [
                    styles.cardIconButton,
                    styles.cardDeleteButton,
                    pressed && styles.productActionPressed,
                  ]}
                >
                  {deleting ? (
                    <ActivityIndicator color={colors.error} size="small" />
                  ) : (
                    <Ionicons
                      color={colors.error}
                      name="trash-outline"
                      size={17}
                    />
                  )}
                </Pressable>
              </View>
              <View style={styles.productHero}>
                <Pressable
                  accessibilityRole="button"
                  disabled={!productImageUrl?.trim()}
                  onPress={() => setPhotoViewerVisible(true)}
                >
                  <RemoteImage
                    accessibilityLabel={`${item.name} product photo`}
                    iconSize={32}
                    style={styles.productImage}
                    uri={productImageUrl}
                  />
                </Pressable>
                <View style={styles.productInfo}>
                  <Text numberOfLines={2} style={styles.productName}>
                    {item.name}
                  </Text>
                  <Text numberOfLines={2} style={styles.productSubtitle}>
                    {item.brand}
                    {item.variant ? ` · ${item.variant}` : ''}
                  </Text>
                  <View style={styles.badgeRow}>
                    <Text
                      numberOfLines={1}
                      style={[styles.badge, styles.categoryBadge]}
                    >
                      {item.category}
                    </Text>
                    {selectedPurchase?.isGift ? (
                      <Text style={[styles.badge, styles.giftBadge]}>Gift</Text>
                    ) : typeof selectedPurchase?.price === 'number' ? (
                      <Text style={[styles.badge, styles.priceBadge]}>
                        ₱{selectedPurchase.price.toLocaleString()}
                      </Text>
                    ) : null}
                    {purchasedCount >= 2 ? (
                      <Text
                        numberOfLines={1}
                        style={[styles.badge, styles.ownershipSummaryBadge]}
                      >
                        {ownershipSummary}
                      </Text>
                    ) : null}
                  </View>
                </View>
              </View>
              <View style={styles.acquiredRow}>
                <Ionicons
                  color={colors.neutralIcon}
                  name="calendar-outline"
                  size={16}
                />
                <Text style={styles.acquiredDate}>
                  {selectedPurchase?.isGift
                    ? 'Gifted on'
                    : 'Bought on'}{' '}
                  {selectedPurchase
                    ? formatPartialDate(
                        selectedPurchase.date.year,
                        selectedPurchase.date.month,
                        selectedPurchase.date.day,
                      )
                    : ''}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => setAddPurchaseVisible(true)}
                style={styles.addAnotherButton}
              >
                <Ionicons color="#374151" name="add" size={18} />
                <Text style={styles.addAnotherText}>Add another</Text>
              </Pressable>
              <Pressable
                accessibilityHint="Opens the rating editor. Changes are saved when you tap Save rating."
                accessibilityLabel={
                  item.rating
                    ? `Tap to change rating. Current rating: ${item.rating} out of 5`
                    : 'Tap to change rating. Not rated yet'
                }
                accessibilityRole="button"
                onPress={openRatingModal}
                style={({ pressed }) => [
                  styles.ratingCard,
                  pressed && styles.ratingCardPressed,
                ]}
              >
                <View style={styles.ratingInfo}>
                  <Text style={styles.ratingTitle}>Tap to change rating</Text>
                  <StarRating rating={item.rating ?? 0} size={20} />
                </View>
                <View style={styles.ratingActionIcon}>
                  <Ionicons
                    color={colors.brand}
                    name="chevron-forward"
                    size={18}
                  />
                </View>
              </Pressable>
            </View>

            {purchases.length >= 2 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.purchaseTabs}
                style={styles.purchaseTabsScroller}
              >
                {[...purchases]
                  .sort((left, right) =>
                    right.purchaseNumber - left.purchaseNumber,
                  )
                  .map((purchase) => {
                  const selected = selectedPurchase?.id === purchase.id;
                  const finished = purchasePillLabel(purchase).includes('Finished');
                  return (
                    <Pressable
                      key={purchase.id}
                      onPress={() => setSelectedPurchaseId(purchase.id)}
                      style={[
                        styles.purchaseTab,
                        selected && styles.purchaseTabSelected,
                      ]}
                    >
                      {finished ? (
                        <Ionicons
                          color={colors.success}
                          name="checkmark-circle"
                          size={13}
                        />
                      ) : null}
                      <Text
                        style={[
                          styles.purchaseTabText,
                          selected && styles.purchaseTabTextSelected,
                        ]}
                      >
                        {purchasePillLabel(purchase)}
                      </Text>
                    </Pressable>
                  );
                  })}
              </ScrollView>
            ) : null}

            <View
              style={[
                styles.progressCard,
                isProductFinished && styles.progressCardCompleted,
                isProductFinished && styles.progressCardFinishedCompact,
                isNaturallyFinished && styles.progressCardNaturallyFinished,
                isProductFinished &&
                  selectedPurchase?.finishReason === 'trash' &&
                  styles.progressCardThrownAway,
                isProductFinished &&
                  selectedPurchase?.finishReason === 'giveaway' &&
                  styles.progressCardGivenAway,
                !isProductFinished && styles.progressCardInProgress,
              ]}
            >
              <View style={styles.progressHeader}>
                <View style={styles.progressHeaderText}>
                  <View style={styles.progressTitleLine}>
                    <Ionicons
                      color={
                        isProductFinished
                          ? isNaturallyFinished
                            ? colors.progressComplete
                            : '#7A4E00'
                          : colors.brand
                      }
                      name={
                        isProductFinished
                          ? isNaturallyFinished
                            ? 'checkmark-circle'
                            : selectedPurchase?.finishReason === 'trash'
                              ? 'trash-outline'
                              : 'gift-outline'
                          : 'trending-up-outline'
                      }
                      size={18}
                    />
                    <Text
                      style={[
                        styles.progressTitle,
                        isProductFinished && styles.progressTitleCompleted,
                        !isProductFinished && styles.progressTitleInProgress,
                        isProductFinished && {
                          color: isNaturallyFinished
                            ? colors.progressComplete
                            : '#7A4E00',
                        },
                      ]}
                    >
                      {isNaturallyFinished
                        ? 'Product finished'
                        : isProductFinished
                            ? finishReasonLabel === 'Product given away'
                              ? 'Product Given Away'
                              : finishReasonLabel === 'Product thrown away'
                                ? 'Product Thrown Away'
                                : 'Product finished'
                        : 'Product in progress'}
                    </Text>
                  </View>
                  {isProductFinished && finishedAtLabel ? (
                    <Text
                      style={[
                        styles.progressSubtitle,
                        styles.progressSubtitleFinished,
                      ]}
                    >
                      {selectedPurchase?.finishReason === 'giveaway'
                        ? 'Gave away on '
                        : 'Thrown away on '}
                      {finishedAtLabel}
                    </Text>
                  ) : null}
                  {isProductFinished && selectedPurchase?.finishNote ? (
                    <Text
                      style={[
                        styles.finishNote,
                        styles.finishNoteFinished,
                      ]}
                    >
                      {selectedPurchase.finishNote}
                    </Text>
                  ) : null}
                  <Text
                    style={[
                      styles.progressSubtitle,
                      isProductFinished && styles.progressSubtitleCompleted,
                      !isProductFinished && styles.progressSubtitleInProgress,
                    ]}
                  >
                    {!isProductFinished
                      ? 'Keep logging your product use'
                      : null}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.progressValue,
                    isProductFinished
                      ? isNaturallyFinished
                        ? styles.progressValueNaturallyFinished
                        : styles.progressValueFinished
                      : { color: getProgressTextColor(progressPercentage) },
                  ]}
                >
                  {progressPercentage}%
                </Text>
              </View>
              {progressPercentage > 0 && !isProductFinished ? (
                <ProgressBar progress={progressPercentage} />
              ) : null}
              {!isProductFinished ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setLogProgressVisible(true)}
                  style={({ pressed }) => [
                    styles.logProgressButton,
                    pressed && styles.logProgressButtonPressed,
                  ]}
                >
                  <Ionicons
                    color={colors.backgroundPrimary}
                    name="camera-outline"
                    size={18}
                  />
                  <Text style={styles.logProgressButtonText}>
                    Log progress now
                  </Text>
                </Pressable>
              ) : null}
              {selectedPurchase?.status === 'in_progress' ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={openFinishProgress}
                  style={({ pressed }) => [
                    styles.finishProgressButton,
                    pressed && styles.finishProgressButtonPressed,
                  ]}
                >
                  <Text style={styles.finishProgressButtonText}>
                    Finish progress
                  </Text>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.sectionHeading}>
              <View style={styles.rule} />
              <Text style={styles.sectionTitle}>Progress history</Text>
              <View style={styles.rule} />
            </View>
            {logsLoading ? (
              <ActivityIndicator color={colors.neutralIcon} />
            ) : logsError ? (
              <Text style={styles.error}>{logsError.message}</Text>
            ) : selectedLogs.length ? (
              <View style={styles.logs}>
                {selectedLogs.map((log, index) => (
                  <ProgressLogCard
                    key={log.id}
                    log={log}
                    onDelete={() => handleDeleteProgressLog(log)}
                    onEdit={
                      index === 0 ? () => setProgressLogToEdit(log) : undefined
                    }
                  />
                ))}
              </View>
            ) : (
              <Text style={styles.empty}>
                Progress photos will appear here as you log updates.
              </Text>
            )}
          </ScrollView>
        ) : null}
      </SafeAreaView>
      <PhotoViewerModal
        caption={item?.name}
        onClose={() => setPhotoViewerVisible(false)}
        uri={productImageUrl}
        visible={photoViewerVisible}
      />
      <Modal
        animationType="fade"
        onRequestClose={closeRatingModal}
        transparent
        visible={ratingModalVisible}
      >
        <View style={styles.ratingModalOverlay}>
          <Pressable
            accessibilityLabel="Close rating dialog"
            disabled={savingRating}
            onPress={closeRatingModal}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.ratingModalCard}>
            <View style={styles.ratingModalHeader}>
              <View style={styles.ratingModalHeading}>
                <Text style={styles.ratingModalTitle}>Change rating</Text>
                <Text numberOfLines={1} style={styles.ratingModalSubtitle}>
                  {item?.name}
                </Text>
              </View>
              <Pressable
                accessibilityLabel="Close rating dialog"
                accessibilityRole="button"
                disabled={savingRating}
                onPress={closeRatingModal}
                style={styles.ratingModalCloseButton}
              >
                <Ionicons
                  color={colors.neutralIcon}
                  name="close"
                  size={20}
                />
              </Pressable>
            </View>
            <View style={styles.ratingModalStars}>
              <StarRatingInput
                disabled={savingRating}
                onRatingChange={setDraftRating}
                rating={draftRating}
              />
            </View>
            <Text style={styles.ratingModalScore}>
              {draftRating > 0
                ? `${draftRating} out of 5 stars`
                : 'Tap a star to choose a rating'}
            </Text>
            <View style={styles.ratingModalActions}>
              <Pressable
                accessibilityRole="button"
                disabled={savingRating}
                onPress={() => void saveRating()}
                style={[
                  styles.ratingModalAction,
                  styles.ratingSaveButton,
                  savingRating && styles.productActionPressed,
                ]}
              >
                {savingRating ? (
                  <ActivityIndicator color={colors.backgroundPrimary} />
                ) : (
                  <Text style={styles.ratingSaveText}>Save rating</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <LogProgressModal
        currentProgress={progressPercentage}
        itemId={item?.id ?? id}
        itemName={item?.name ?? 'Product'}
        onClose={() => setLogProgressVisible(false)}
        onFinished={() => setCompletionCelebrationVisible(true)}
        onSave={saveProgress}
        visible={logProgressVisible}
      />
      <Modal
        animationType="fade"
        onRequestClose={() => {
          if (!savingFinish) setFinishProgressVisible(false);
        }}
        statusBarTranslucent
        transparent
        visible={finishProgressVisible}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.finishModalOverlay}
        >
          <Pressable
            accessibilityLabel="Close finish progress dialog"
            disabled={savingFinish}
            onPress={() => setFinishProgressVisible(false)}
            style={StyleSheet.absoluteFill}
          />
          <SafeAreaView edges={['bottom']} style={styles.finishSheet}>
            <View style={styles.finishSheetHeader}>
              <View style={styles.finishSheetHeading}>
                <Text style={styles.finishSheetTitle}>Finish progress</Text>
                <Text numberOfLines={1} style={styles.finishSheetSubtitle}>
                  {item?.name} · #{selectedPurchase?.purchaseNumber}
                </Text>
              </View>
              <Pressable
                accessibilityLabel="Close finish progress dialog"
                accessibilityRole="button"
                disabled={savingFinish}
                onPress={() => setFinishProgressVisible(false)}
                style={styles.finishSheetClose}
              >
                <Ionicons color={colors.mutedText} name="close" size={22} />
              </Pressable>
            </View>
            <Text style={styles.finishReasonLabel}>Reason</Text>
            <View style={styles.finishReasonRow}>
              {(
                [
                  ['giveaway', 'Giveaway'],
                  ['trash', 'Throw away'],
                ] as const
              ).map(([value, label]) => {
                const selected = finishReason === value;
                return (
                  <Pressable
                    accessibilityRole="button"
                    disabled={savingFinish}
                    key={value}
                    onPress={() => setFinishReason(value)}
                    style={[
                      styles.finishReasonChip,
                      selected && styles.finishReasonChipSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.finishReasonText,
                        selected && styles.finishReasonTextSelected,
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.finishNoteLabelRow}>
              <Text style={styles.finishFieldLabel}>Note (optional)</Text>
              <Text style={styles.finishCharacterCount}>
                {finishNote.length}/50
              </Text>
            </View>
            <TextInput
              editable={!savingFinish}
              maxLength={50}
              onChangeText={setFinishNote}
              placeholder="Add a short note"
              placeholderTextColor={colors.mutedText}
              style={styles.finishNoteInput}
              value={finishNote}
            />
            <Pressable
              accessibilityRole="button"
              disabled={savingFinish}
              onPress={() => void saveFinishedProgress()}
              style={[
                styles.finishConfirmButton,
                savingFinish && styles.finishConfirmButtonDisabled,
              ]}
            >
              {savingFinish ? (
                <ActivityIndicator color={colors.backgroundPrimary} />
              ) : (
                <Text style={styles.finishConfirmText}>Confirm finish</Text>
              )}
            </Pressable>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </Modal>
      <CompletionCelebrationModal
        daysToFinish={daysToFinish}
        isApproximateDays={isApproximateDays}
        itemName={item?.name ?? 'Product'}
        onClose={() => setCompletionCelebrationVisible(false)}
        visible={completionCelebrationVisible}
      />
      {progressLogToEdit ? (
        <EditProgressModal
          initialProgress={progressLogToEdit.progress_percentage}
          itemName={item?.name ?? 'Product'}
          onClose={() => setProgressLogToEdit(null)}
          onSave={saveProgressCorrection}
          visible
        />
      ) : null}
      <AddPanItemModal
        initialItem={item ?? undefined}
        onClose={() => setEditVisible(false)}
        onSave={saveProductChanges}
        visible={editVisible}
      />
      <AddPurchaseModal
        lastBoughtPrice={
          [...purchases].reverse().find((purchase) => !purchase.isGift)?.price ??
          undefined
        }
        nextEntryNumber={
          purchases.reduce(
            (maximum, purchase) => Math.max(maximum, purchase.purchaseNumber),
            0,
          ) + 1
        }
        onClose={() => setAddPurchaseVisible(false)}
        onSave={(purchase) => void saveAnotherPurchase(purchase)}
        productName={item?.name ?? 'Product'}
        visible={addPurchaseVisible}
      />
      <ConfirmationModal
        confirmText="Delete product"
        loading={deleting}
        message={
          item
            ? `${item.name} will be permanently deleted. This action cannot be undone.`
            : 'This product will be permanently deleted. This action cannot be undone.'
        }
        onCancel={() => setDeleteConfirmationVisible(false)}
        onConfirm={() => void handleDelete()}
        title="Delete product?"
        variant="destructive"
        visible={deleteConfirmationVisible}
      />
    </>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.backgroundPrimary,
  },
  header: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 0,
    backgroundColor: colors.backgroundPrimary,
  },
  backButton: {
    position: 'absolute',
    left: spacing.md,
    zIndex: 1,
  },
  loader: {
    flex: 1,
  },
  content: {
    padding: spacing.md,
    paddingTop: 2,
    paddingBottom: spacing.xl,
  },
  productCard: {
    position: 'relative',
    padding: spacing.md,
    backgroundColor: colors.backgroundPrimary,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 20,
    gap: spacing.md,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  productHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingRight: 78,
  },
  productImage: {
    width: 88,
    height: 112,
    borderRadius: 14,
    backgroundColor: '#F4F2EE',
  },
  productInfo: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    gap: spacing.xs,
    paddingRight: 2,
  },
  cardIconActions: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    gap: 6,
    zIndex: 2,
  },
  cardIconButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F2F3F5',
    borderWidth: 1,
    borderColor: '#E2E5E9',
    borderRadius: 17,
  },
  cardDeleteButton: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FEE2E2',
  },
  productName: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 21,
  },
  productSubtitle: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
  },
  acquiredRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  acquiredDate: {
    flex: 1,
    color: colors.mutedText,
    fontSize: 12,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  badge: {
    borderRadius: 10,
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 11,
    fontWeight: '600',
  },
  categoryBadge: {
    color: colors.brand,
    backgroundColor: colors.brandSurface,
  },
  priceBadge: {
    color: colors.brand,
    backgroundColor: colors.brandSurface,
    fontWeight: '700',
  },
  giftBadge: {
    color: colors.success,
    backgroundColor: colors.backgroundSecondary,
  },
  purchaseTabsScroller: {
    alignSelf: 'stretch',
    marginVertical: 14,
  },
  purchaseTabs: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  purchaseTab: {
    height: 34,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 10,
    backgroundColor: '#F2F3F5',
    borderWidth: 1,
    borderColor: '#E2E5E9',
    borderRadius: 17,
  },
  purchaseTabSelected: {
    backgroundColor: '#E5E7EB',
    borderColor: '#374151',
  },
  purchaseTabText: {
    color: '#6B7280',
    fontSize: 12,
    fontWeight: '600',
  },
  purchaseTabTextSelected: {
    color: '#111827',
  },
  ownershipSummaryBadge: {
    color: '#374151',
    backgroundColor: '#F2F3F5',
    borderWidth: 1,
    borderColor: '#E2E5E9',
  },
  addAnotherButton: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: spacing.sm,
    backgroundColor: '#F2F3F5',
    borderWidth: 1,
    borderColor: '#E2E5E9',
    borderRadius: 12,
  },
  addAnotherText: {
    color: '#374151',
    fontSize: 13,
    fontWeight: '700',
  },
  productActionButton: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderRadius: 12,
  },
  editProductButton: {
    backgroundColor: colors.neutralSurface,
    borderColor: colors.border,
  },
  deleteProductButton: {
    backgroundColor: colors.errorSurface,
    borderColor: colors.errorSurface,
  },
  productActionPressed: {
    opacity: 0.75,
  },
  editProductText: {
    color: colors.neutralIcon,
    fontSize: 13,
    fontWeight: '700',
  },
  deleteProductText: {
    color: colors.error,
    fontSize: 13,
    fontWeight: '700',
  },
  ratingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.backgroundSecondary,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
  },
  ratingCardPressed: {
    opacity: 0.8,
  },
  ratingInfo: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },
  ratingTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  ratingActionIcon: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brandSurface,
    borderRadius: 17,
  },
  ratingModalOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  ratingModalCard: {
    width: '100%',
    maxWidth: 400,
    padding: 24,
    backgroundColor: colors.backgroundPrimary,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 20,
  },
  ratingModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  ratingModalHeading: {
    flex: 1,
    minWidth: 0,
  },
  ratingModalTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  ratingModalSubtitle: {
    color: colors.mutedText,
    fontSize: 13,
    marginTop: 3,
  },
  ratingModalCloseButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.neutralSurface,
    borderRadius: 18,
  },
  ratingModalStars: {
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  ratingModalScore: {
    color: colors.mutedText,
    fontSize: 13,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  ratingModalActions: {
    marginTop: spacing.lg,
  },
  ratingModalAction: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  ratingSaveButton: {
    backgroundColor: colors.brand,
  },
  ratingSaveText: {
    color: colors.backgroundPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  progressCard: {
    padding: spacing.md,
    marginTop: spacing.md,
    gap: spacing.sm,
    backgroundColor: colors.backgroundSecondary,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 14,
  },
  progressCardCompleted: {
    backgroundColor: '#FAF5E8',
    borderColor: '#E8DDBB',
  },
  progressCardFinishedCompact: {
    gap: 0,
  },
  progressCardNaturallyFinished: {
    backgroundColor: '#EEF7F0',
    borderColor: '#A7D7B1',
  },
  progressCardThrownAway: {
    backgroundColor: '#FAF5E8',
    borderColor: '#E8DDBB',
  },
  progressCardGivenAway: {
    backgroundColor: '#FAF5E8',
    borderColor: '#E8DDBB',
  },
  progressCardInProgress: {
    backgroundColor: colors.brandSurface,
    borderColor: colors.brand,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  progressHeaderText: {
    flex: 1,
    minWidth: 0,
  },
  progressTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  progressTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  progressTitleCompleted: {
    color: '#7A4E00',
  },
  progressTitleInProgress: {
    color: colors.brand,
  },
  progressSubtitle: {
    color: colors.mutedText,
    fontSize: 12,
    marginTop: 3,
  },
  progressSubtitleCompleted: {
    color: colors.mutedText,
  },
  progressSubtitleFinished: {
    color: '#7A4E00',
  },
  progressSubtitleInProgress: {
    color: colors.brand,
  },
  progressValue: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 1,
  },
  progressValueFinished: {
    color: '#7A4E00',
  },
  progressValueNaturallyFinished: {
    color: colors.progressComplete,
  },
  logProgressButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: 12,
    backgroundColor: colors.brand,
  },
  logProgressButtonCompleted: {
    borderWidth: 1,
    borderColor: '#E2E5E9',
    backgroundColor: colors.backgroundPrimary,
  },
  logProgressButtonText: {
    color: colors.backgroundPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  logProgressButtonTextCompleted: {
    color: '#374151',
  },
  logProgressButtonPressed: {
    opacity: 0.82,
  },
  finishProgressButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E5E9',
    borderRadius: 12,
    backgroundColor: '#F2F3F5',
  },
  finishProgressButtonPressed: {
    opacity: 0.82,
  },
  finishProgressButtonText: {
    color: '#374151',
    fontSize: 13,
    fontWeight: '700',
  },
  finishNote: {
    color: colors.mutedText,
    fontSize: 12,
    fontStyle: 'italic',
  },
  finishNoteFinished: {
    color: '#7A4E00',
  },
  finishDate: {
    color: colors.mutedText,
    fontSize: 12,
  },
  finishModalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  finishSheet: {
    width: '100%',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: 20,
    backgroundColor: colors.backgroundPrimary,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  finishSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  finishSheetHeading: {
    flex: 1,
    minWidth: 0,
  },
  finishSheetTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  finishSheetSubtitle: {
    color: colors.mutedText,
    fontSize: 13,
    marginTop: 3,
  },
  finishSheetClose: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F2F3F5',
    borderRadius: 18,
  },
  finishFieldLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  finishReasonLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
    marginTop: spacing.lg,
  },
  finishReasonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  finishReasonChip: {
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    backgroundColor: '#F2F3F5',
    borderWidth: 1,
    borderColor: '#E2E5E9',
    borderRadius: 18,
  },
  finishReasonChipSelected: {
    backgroundColor: '#374151',
    borderColor: '#374151',
  },
  finishReasonText: {
    color: '#6B7280',
    fontSize: 12,
    fontWeight: '700',
  },
  finishReasonTextSelected: {
    color: colors.backgroundPrimary,
  },
  finishNoteLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
  },
  finishCharacterCount: {
    color: colors.mutedText,
    fontSize: 12,
  },
  finishNoteInput: {
    minHeight: 44,
    marginTop: spacing.sm,
    paddingHorizontal: 12,
    color: colors.text,
    backgroundColor: '#F2F3F5',
    borderWidth: 1,
    borderColor: '#E2E5E9',
    borderRadius: 12,
  },
  finishConfirmButton: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.lg,
    backgroundColor: '#7A2033',
    borderRadius: 12,
  },
  finishConfirmButtonDisabled: {
    opacity: 0.7,
  },
  finishConfirmText: {
    color: colors.backgroundPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginVertical: spacing.lg,
  },
  rule: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  sectionTitle: {
    color: colors.mutedText,
    fontSize: 12,
  },
  logs: {
    gap: spacing.md,
  },
  empty: {
    color: colors.mutedText,
    fontSize: 13,
    textAlign: 'center',
    padding: spacing.lg,
  },
  error: {
    color: colors.error,
    padding: spacing.md,
    backgroundColor: colors.errorSurface,
    borderRadius: 12,
    textAlign: 'center',
  },
});
