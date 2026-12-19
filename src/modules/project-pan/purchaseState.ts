import type { PurchaseEntry, VanityItem } from '../../types';

export function getActivePurchase(item: VanityItem): PurchaseEntry | undefined {
  const purchases = item.purchases;
  if (!purchases?.length) return undefined;

  const inProgress = purchases
    .filter((purchase) => purchase.status !== 'finished')
    .sort((left, right) => right.purchaseNumber - left.purchaseNumber);
  if (inProgress.length) return inProgress[0];

  return [...purchases].sort(
    (left, right) => right.purchaseNumber - left.purchaseNumber,
  )[0];
}

export function getPurchaseProgress(item: VanityItem): number {
  const activePurchase = getActivePurchase(item);
  if (!activePurchase) {
    return item.progress_percentage ?? item.current_progress ?? 0;
  }

  const purchaseLogs = (item.progress_logs ?? []).filter((log) =>
    activePurchase.id === 'purchase-1'
      ? log.purchase_id == null || log.purchase_id === 'purchase-1'
      : log.purchase_id === activePurchase.id,
  );
  if (purchaseLogs.length) {
    const latestLog = [...purchaseLogs].sort(
      (left, right) =>
        Date.parse(right.logged_at ?? '') - Date.parse(left.logged_at ?? ''),
    )[0];
    if (typeof latestLog?.progress_percentage === 'number') {
      return latestLog.progress_percentage;
    }
  }

  if (typeof activePurchase.progress === 'number') {
    return activePurchase.progress;
  }

  const latestLog = activePurchase.progressLogs?.[0];
  if (typeof latestLog?.progress_percentage === 'number') {
    return latestLog.progress_percentage;
  }

  return activePurchase.status === 'finished' ? 100 : 0;
}

export function isPurchaseFinished(item: VanityItem): boolean {
  const activePurchase = getActivePurchase(item);
  return activePurchase
    ? activePurchase.status === 'finished' || getPurchaseProgress(item) >= 100
    : item.status === 'finished';
}
