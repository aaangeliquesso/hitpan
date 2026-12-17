import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../../lib/supabase';
import { getAuthenticatedUserId } from '../../lib/supabaseAuth';
import { colors, spacing } from '../../shared/ui/theme';
import type { WishlistItem } from '../../types';

type PeriodMode = 'monthly' | 'yearly';

type WrappedPanItem = {
  id: string;
  name: string;
  category: string;
  rating?: number;
  acquired_on: string;
  status: 'active' | 'finished' | 'decluttered';
  current_progress: number;
  progress_percentage?: number | null;
  created_at: string;
  updated_at: string;
  progress_logs?: Array<{
    logged_at: string;
    progress_percentage: number;
  }>;
};

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function getDateParts(value: string): { year: number; month: number } | null {
  const timestamp = Date.parse(value);
  if (!Number.isNaN(timestamp)) {
    const date = new Date(timestamp);
    return { year: date.getUTCFullYear(), month: date.getUTCMonth() };
  }
  const match = /^(\d{4})-(\d{2})/.exec(value);
  return match ? { year: Number(match[1]), month: Number(match[2]) - 1 } : null;
}

function inPeriod(
  value: string,
  mode: PeriodMode,
  year: number,
  month: number,
): boolean {
  const parts = getDateParts(value);
  if (!parts) return false;
  return parts.year === year && (mode === 'yearly' || parts.month === month);
}

function latestCompletionDate(item: WrappedPanItem): string | null {
  const logs = [...(item.progress_logs ?? [])].sort(
    (left, right) => Date.parse(right.logged_at) - Date.parse(left.logged_at),
  );
  const completedLog = logs.find((log) => log.progress_percentage >= 100);
  if (completedLog) return completedLog.logged_at;

  const current =
    item.progress_logs?.[0]?.progress_percentage ??
    item.progress_percentage ??
    item.current_progress;
  if (item.status === 'finished' || current >= 100) {
    return item.updated_at;
  }
  return null;
}

function getPanProgressStartDate(item: WrappedPanItem): string | null {
  const logs = [...(item.progress_logs ?? [])].sort(
    (left, right) => Date.parse(left.logged_at) - Date.parse(right.logged_at),
  );
  return logs[0]?.logged_at ?? item.created_at ?? null;
}

function getPanTrackedDate(item: WrappedPanItem): string | null {
  if (item.status === 'decluttered') return null;
  return item.progress_logs?.length
    ? getPanProgressStartDate(item)
    : item.created_at || null;
}

async function retryOperation<T>(
  operation: () => PromiseLike<T>,
  attempts = 3,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await operation();
    } catch (cause) {
      lastError = cause;
      if (attempt < attempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

export default function WrappedScreen() {
  const router = useRouter();
  const now = new Date();
  const [mode, setMode] = useState<PeriodMode>('monthly');
  const [year, setYear] = useState(now.getUTCFullYear());
  const [month, setMonth] = useState(now.getUTCMonth());
  const [panItems, setPanItems] = useState<WrappedPanItem[]>([]);
  const [wishlistItems, setWishlistItems] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    void (async () => {
      try {
        const userId = await retryOperation(() =>
          getAuthenticatedUserId('Sign in to view Wrapped.'),
        );
        const panPageSize = 500;
        const pan: WrappedPanItem[] = [];
        for (let offset = 0; ; offset += panPageSize) {
          const { data, error: panError } = await retryOperation(() =>
            supabase
              .from('vanity_items')
              .select('*, progress_logs(logged_at,progress_percentage)')
              .eq('user_id', userId)
              .range(offset, offset + panPageSize - 1)
              .returns<WrappedPanItem[]>(),
          );
          if (panError) throw panError;
          pan.push(...data);
          if (data.length < panPageSize) break;
        }

        const wishlistPageSize = 500;
        const wishlist: WishlistItem[] = [];
        for (let offset = 0; ; offset += wishlistPageSize) {
          const { data, error: wishlistError } = await retryOperation(() =>
            supabase
              .from('wishlist_items')
              .select('*')
              .eq('user_id', userId)
              .range(offset, offset + wishlistPageSize - 1)
              .returns<WishlistItem[]>(),
          );
          if (wishlistError) throw wishlistError;
          wishlist.push(...data);
          if (data.length < wishlistPageSize) break;
        }

        if (active) {
          setPanItems(pan);
          setWishlistItems(wishlist);

          const availablePeriods = new Set<string>();
          for (const item of wishlist) {
            const parts = getDateParts(item.created_at);
            if (parts) availablePeriods.add(`${parts.year}-${parts.month}`);
          }
          for (const item of pan) {
            if (item.status === 'decluttered') continue;
            const value = getPanTrackedDate(item);
            if (!value) continue;
            const parts = getDateParts(value);
            if (parts) availablePeriods.add(`${parts.year}-${parts.month}`);
          }

          const periods = [...availablePeriods]
            .map((key) => {
              const [periodYear, periodMonth] = key.split('-').map(Number);
              return { year: periodYear, month: periodMonth };
            })
            .sort((left, right) =>
              right.year - left.year || right.month - left.month,
            );

          if (periods[0]) {
            setYear(periods[0].year);
            setMonth(periods[0].month);
          }
        }
      } catch (cause) {
        if (active) {
          const message =
            cause instanceof Error
              ? cause.message
              : typeof cause === 'object' &&
                  cause !== null &&
                  'message' in cause &&
                  typeof cause.message === 'string'
                ? cause.message
                : 'Unable to load Wrapped.';
          setError(message);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const periodWishlist = useMemo(
    () => wishlistItems.filter((item) => inPeriod(item.created_at, mode, year, month)),
    [wishlistItems, mode, year, month],
  );

  const trackedPan = useMemo(
    () =>
      panItems.filter(
        (item) =>
          item.status !== 'decluttered' &&
          !!getPanTrackedDate(item) &&
          inPeriod(getPanTrackedDate(item)!, mode, year, month),
      ),
    [panItems, mode, year, month],
  );

  const finishedPan = useMemo(
    () =>
      panItems.filter((item) => {
        const trackedDate = getPanTrackedDate(item);
        return (
          !!trackedDate &&
          inPeriod(trackedDate, mode, year, month) &&
          latestCompletionDate(item) !== null
        );
      }),
    [panItems, mode, year, month],
  );

  const periodHasActivity =
    periodWishlist.length > 0 ||
    trackedPan.length > 0 ||
    finishedPan.length > 0;
  const progressLoggedPanCount = new Set(
    panItems
      .filter(
        (item) =>
          item.status !== 'decluttered' &&
          item.progress_logs?.some((log) =>
            inPeriod(log.logged_at, mode, year, month),
          ),
      )
      .map((item) => item.id),
  ).size;
  const totalTracked = progressLoggedPanCount;

  const bought = periodWishlist.filter((item) => item.is_bought).length;
  const unbought = periodWishlist.length - bought;
  const needs = periodWishlist.filter((item) => item.is_need).length;
  const wants = periodWishlist.length - needs;
  const boughtPercentage = periodWishlist.length
    ? Math.round((bought / periodWishlist.length) * 100)
    : 0;
  const unboughtPercentage = periodWishlist.length ? 100 - boughtPercentage : 0;
  const completionDenominator = Math.max(trackedPan.length, finishedPan.length);
  const completionPercentage = completionDenominator
    ? Math.round((finishedPan.length / completionDenominator) * 100)
    : 0;

  const finishedCategories = finishedPan.reduce<Record<string, number>>(
    (counts, item) => {
      counts[item.category || 'Uncategorized'] =
        (counts[item.category || 'Uncategorized'] ?? 0) + 1;
      return counts;
    },
    {},
  );
  const topCategory =
    Object.entries(finishedCategories).sort(
      (left, right) => right[1] - left[1] || left[0].localeCompare(right[0]),
    )[0]?.[0] ?? '—';

  const ratedFinished = finishedPan.filter(
    (item) =>
      typeof item.rating === 'number' &&
      item.rating >= 1 &&
      item.rating <= 5,
  );
  const holyGrails = ratedFinished.filter((item) => (item.rating ?? 0) >= 4).length;
  const wontRebuy = ratedFinished.filter((item) => (item.rating ?? 0) <= 3).length;

  const durations = finishedPan
    .map((item) => {
      const completionDate = latestCompletionDate(item);
      if (!completionDate) return null;
      const progressStartDate = getPanProgressStartDate(item);
      if (!progressStartDate) return null;
      const start = Date.parse(progressStartDate);
      const end = Date.parse(completionDate);
      if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
      return Math.round((end - start) / (24 * 60 * 60 * 1000));
    })
    .filter((days): days is number => days !== null);
  const averageDays = durations.length
    ? Math.round(durations.reduce((sum, days) => sum + days, 0) / durations.length)
    : null;

  const periodLabel =
    mode === 'monthly' ? `${MONTHS[month]} ${year}` : `${year}`;

  const availableMonthlyPeriods = useMemo(() => {
    const periods = new Set<string>();
    for (const item of wishlistItems) {
      const parts = getDateParts(item.created_at);
      if (parts) periods.add(`${parts.year}-${parts.month}`);
    }
    for (const item of panItems) {
      if (item.status === 'decluttered') continue;
      const value = getPanTrackedDate(item);
      if (!value) continue;
      const parts = getDateParts(value);
      if (parts) periods.add(`${parts.year}-${parts.month}`);
    }
    return [...periods]
      .map((key) => {
        const [periodYear, periodMonth] = key.split('-').map(Number);
        return { year: periodYear, month: periodMonth };
      })
      .sort((left, right) =>
        right.year - left.year || right.month - left.month,
      );
  }, [panItems, wishlistItems]);

  const availableYears = useMemo(
    () =>
      [...new Set(availableMonthlyPeriods.map((period) => period.year))].sort(
        (left, right) => right - left,
      ),
    [availableMonthlyPeriods],
  );

  const monthlyIndex = availableMonthlyPeriods.findIndex(
    (period) => period.year === year && period.month === month,
  );
  const yearIndex = availableYears.indexOf(year);
  const previousDisabled =
    mode === 'monthly'
      ? monthlyIndex < 0 || monthlyIndex >= availableMonthlyPeriods.length - 1
      : yearIndex >= availableYears.length - 1;
  const nextDisabled =
    mode === 'monthly'
      ? monthlyIndex <= 0
      : yearIndex <= 0;

  const stepPeriod = (direction: -1 | 1) => {
    if (mode === 'yearly') {
      const nextIndex = yearIndex + (direction === -1 ? 1 : -1);
      const nextYear = availableYears[nextIndex];
      if (nextYear !== undefined) setYear(nextYear);
      return;
    }
    const nextIndex =
      monthlyIndex + (direction === -1 ? 1 : -1);
    const nextPeriod = availableMonthlyPeriods[nextIndex];
    if (nextPeriod) {
      setYear(nextPeriod.year);
      setMonth(nextPeriod.month);
    }
  };

  const shareSummary = async () => {
    await Share.share({
      message: `${periodLabel} HitPan Wrapped\nWishlist: ${periodWishlist.length} logged · ${unbought} unbought · ${bought} bought\nPan: ${finishedPan.length} finished · ${completionPercentage}% completion\n${holyGrails} Holy Grails · ${wontRebuy} Won't Rebuy`,
    });
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <View style={styles.header}>
        <Pressable
          accessibilityLabel="Close Wrapped"
          accessibilityRole="button"
          onPress={() => router.back()}
          style={styles.closeButton}
        >
          <Ionicons color={colors.textPrimary} name="close" size={22} />
        </Pressable>
        <Text style={styles.headerTitle}>HitPan Wrapped</Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.modeSwitcher}>
        {(['monthly', 'yearly'] as const).map((option) => (
          <Pressable
            key={option}
            onPress={() => setMode(option)}
            style={[styles.modeButton, mode === option && styles.activeModeButton]}
          >
            <Text
              style={[
                styles.modeText,
                mode === option && styles.activeModeText,
              ]}
            >
              {option === 'monthly' ? 'Monthly' : 'Yearly'}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.periodRow}>
        <Pressable
          accessibilityLabel="Previous period"
          disabled={previousDisabled}
          onPress={() => stepPeriod(-1)}
          style={[styles.periodArrow, previousDisabled && styles.disabledArrow]}
        >
          <Ionicons
            color={previousDisabled ? colors.ratingStarEmpty : colors.textPrimary}
            name="chevron-back"
            size={20}
          />
        </Pressable>
        <Text style={styles.periodLabel}>
          {mode === 'monthly' ? periodLabel : year}
        </Text>
        <Pressable
          accessibilityLabel="Next period"
          disabled={nextDisabled}
          onPress={() => stepPeriod(1)}
          style={[styles.periodArrow, nextDisabled && styles.disabledArrow]}
        >
          <Ionicons
            color={nextDisabled ? colors.ratingStarEmpty : colors.textPrimary}
            name="chevron-forward"
            size={20}
          />
        </Pressable>
      </View>

      {loading ? (
        <ActivityIndicator color={colors.brand} style={styles.loader} />
      ) : error ? (
        <Text style={styles.error}>{error}</Text>
      ) : (
        <ScrollView contentContainerStyle={styles.cards} showsVerticalScrollIndicator={false}>
          {!periodHasActivity ? (
            <View style={styles.emptyCard}>
              <Ionicons color={colors.brand} name="sparkles-outline" size={34} />
              <Text style={styles.emptyTitle}>No activity logged for this period yet</Text>
              <Text style={styles.emptyText}>Keep tracking and your next recap will appear here.</Text>
            </View>
          ) : (
            <>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Mindful Wishlist</Text>
                <Text style={styles.bigStat}>{periodWishlist.length} logged</Text>
                <View style={styles.metricRow}>
                  <Text style={styles.sage}>Unbought {unbought} · {unboughtPercentage}%</Text>
                  <Text style={styles.burgundy}>Bought {bought} · {boughtPercentage}%</Text>
                </View>
                <View style={styles.ratioTrack}>
                  {periodWishlist.length > 0 ? (
                    <>
                      <View style={[styles.unboughtBar, { flex: unbought }]} />
                      <View style={[styles.boughtBar, { flex: bought }]} />
                    </>
                  ) : null}
                </View>
                <View style={styles.metricRow}>
                  <Text style={styles.sage}>Need {needs}</Text>
                  <Text style={styles.neutral}>Want {wants}</Text>
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>Project Pan</Text>
                <View style={styles.panSummaryRow}>
                  <View style={styles.panMetric}>
                    <Text style={styles.bigStat}>{totalTracked}</Text>
                    <Text style={styles.detail}>products with progress logged</Text>
                  </View>
                  <View style={styles.panMetric}>
                    <Text style={styles.bigStat}>{finishedPan.length}</Text>
                    <Text style={styles.detail}>finished</Text>
                  </View>
                  <View style={styles.panMetric}>
                    <Text style={styles.accentStat}>{completionPercentage}%</Text>
                    <Text style={styles.detail}>completion</Text>
                  </View>
                </View>
                <View style={styles.cardDivider} />
                <Text style={styles.subsectionTitle}>Top finished category</Text>
                <Text style={styles.detail}>{topCategory}</Text>
                <View style={styles.cardDivider} />
                <Text style={styles.subsectionTitle}>Repurchase Verdict</Text>
                <View style={styles.metricRow}>
                  <Text style={styles.sage}>Holy Grails {holyGrails}</Text>
                  <Text style={styles.burgundy}>Won't Rebuy {wontRebuy}</Text>
                </View>
                <Text style={styles.detail}>
                  Average Time to Hit Pan: {averageDays === null ? '—' : `${averageDays} days`}
                </Text>
              </View>

              <View style={[styles.card, styles.poster]}>
                <Text style={styles.posterTitle}>{periodLabel} HitPan Wrapped</Text>
                <Text style={styles.posterBullet}>• {totalTracked} items tracked</Text>
                <Text style={styles.posterBullet}>• {periodWishlist.length} wishlist items · {unbought} unbought</Text>
                <Text style={styles.posterBullet}>• {finishedPan.length} products finished · {completionPercentage}%</Text>
                <Text style={styles.posterBullet}>• {holyGrails} Holy Grails · {wontRebuy} Won't Rebuy</Text>
                <Pressable onPress={() => void shareSummary()} style={styles.shareButton}>
                  <Ionicons color="#FFFFFF" name="share-outline" size={18} />
                  <Text style={styles.shareText}>Share Summary</Text>
                </Pressable>
              </View>
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  header: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
  },
  closeButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: colors.backgroundSecondary,
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  headerSpacer: { width: 40 },
  modeSwitcher: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    marginHorizontal: spacing.md,
    padding: 4,
    marginTop: spacing.sm,
    borderRadius: 22,
    backgroundColor: colors.backgroundSecondary,
  },
  modeButton: {
    flex: 1,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
  },
  activeModeButton: { backgroundColor: colors.brand },
  modeText: { color: colors.mutedText, fontSize: 13, fontWeight: '600' },
  activeModeText: { color: '#FFFFFF' },
  periodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  periodArrow: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: colors.backgroundSecondary,
  },
  disabledArrow: {
    opacity: 0.45,
  },
  periodLabel: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  loader: { marginTop: spacing.xl },
  error: {
    color: colors.error,
    marginHorizontal: spacing.md,
    marginTop: spacing.lg,
  },
  cards: {
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: 40,
  },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.backgroundPrimary,
    padding: spacing.md,
    gap: spacing.sm,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  introCard: {
    alignItems: 'center',
    backgroundColor: '#FFF8F9',
    paddingVertical: spacing.lg,
  },
  eyebrow: {
    color: colors.brand,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  heroTitle: {
    color: colors.brand,
    fontSize: 52,
    lineHeight: 56,
    fontWeight: '800',
  },
  heroCaption: { color: colors.mutedText, fontSize: 13 },
  cardTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  bigStat: { color: colors.brand, fontSize: 26, lineHeight: 32, fontWeight: '800' },
  accentStat: { color: colors.progressComplete, fontSize: 16, fontWeight: '700' },
  detail: { color: colors.mutedText, fontSize: 13 },
  panSummaryRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  panMetric: {
    flex: 1,
  },
  cardDivider: {
    height: 1,
    backgroundColor: colors.border,
  },
  subsectionTitle: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  sage: { color: colors.progressComplete, fontSize: 13, fontWeight: '700' },
  burgundy: { color: colors.brand, fontSize: 13, fontWeight: '700' },
  neutral: { color: colors.mutedText, fontSize: 13, fontWeight: '700' },
  ratioTrack: {
    height: 12,
    overflow: 'hidden',
    flexDirection: 'row',
    borderRadius: 6,
    backgroundColor: colors.backgroundSecondary,
  },
  unboughtBar: { backgroundColor: colors.progressComplete },
  boughtBar: { backgroundColor: colors.brand },
  emptyCard: {
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.backgroundPrimary,
    paddingHorizontal: spacing.lg,
    paddingVertical: 40,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 1,
  },
  emptyTitle: {
    textAlign: 'center',
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginTop: spacing.sm,
  },
  emptyText: {
    textAlign: 'center',
    color: colors.mutedText,
    fontSize: 13,
    lineHeight: 19,
    marginTop: spacing.sm,
  },
  poster: {
    backgroundColor: '#FFF8F9',
    borderColor: 'rgba(122, 32, 51, 0.18)',
  },
  posterTitle: { color: colors.brand, fontSize: 20, fontWeight: '800' },
  posterBullet: { color: colors.textPrimary, fontSize: 14, lineHeight: 21 },
  shareButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: 12,
    backgroundColor: colors.brand,
    marginTop: spacing.sm,
  },
  shareText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
