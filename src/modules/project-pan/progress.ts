import type { ProgressLog, VanityItem } from '../../types';
import { colors } from '../../shared/ui/theme';

type ProgressPercentageLog = Pick<ProgressLog, 'progress_percentage'>;
type ProgressPercentageItem = Pick<VanityItem, 'current_progress'> &
  Partial<Pick<VanityItem, 'progress_percentage'>>;

type PanCompletionItem = {
  status: VanityItem['status'];
  current_progress: number;
  progress_percentage?: number | null;
  progress_logs?: ProgressPercentageLog[];
};

export function getCurrentProgressPercentage(
  item: ProgressPercentageItem,
  latestLog?: ProgressPercentageLog,
): number {
  return (
    latestLog?.progress_percentage ??
    item.progress_percentage ??
    item.current_progress
  );
}

export function isPanItemFinished(item: PanCompletionItem): boolean {
  if (item.status === 'decluttered') return false;
  if (item.progress_logs?.length) {
    return getCurrentProgressPercentage(item, item.progress_logs[0]) >= 100;
  }
  if (item.progress_percentage !== null && item.progress_percentage !== undefined) {
    return getCurrentProgressPercentage(item) >= 100;
  }
  if (item.status === 'finished') return true;
  return getCurrentProgressPercentage(item, item.progress_logs?.[0]) >= 100;
}

export function getProgressTextColor(progressValue: number) {
  return progressValue === 100 ? colors.progressComplete : colors.brand;
}
