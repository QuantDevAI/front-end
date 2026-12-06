import { theme } from '@/theme';
import type { DashboardKpis } from '@/types/dashboard';

export type Intensity = 'low' | 'medium' | 'high';

export const INTENSITY_COLORS: Record<Intensity, string> = {
  low: theme.colors.danger,
  medium: theme.colors.rating,
  high: theme.colors.success,
};

type Thresholds = {
  medium: number;
  high: number;
};

function intensityOf(value: number, thresholds: Thresholds): Intensity {
  if (value >= thresholds.high) {
    return 'high';
  }

  if (value >= thresholds.medium) {
    return 'medium';
  }

  return 'low';
}

export const KPI_THRESHOLDS = {
  favoriteCount: { medium: 3, high: 10 },
  ratedCount: { medium: 5, high: 15 },
  rewatchCount: { medium: 2, high: 5 },
  totalMinutesWatched: { medium: 600, high: 3000 },
  watchedCount: { medium: 5, high: 20 },
  watchlistCount: { medium: 3, high: 10 },
} satisfies Record<keyof DashboardKpis, Thresholds>;

export function kpiColor(key: keyof DashboardKpis, value: number): string {
  return INTENSITY_COLORS[intensityOf(value, KPI_THRESHOLDS[key])];
}

export function ratingColor(rating: number | null): string {
  if (rating === null) {
    return theme.colors.creamMuted;
  }

  return INTENSITY_COLORS[intensityOf(rating, { medium: 2.5, high: 4 })];
}

export function genreColor(count: number, maxCount: number): string {
  if (maxCount <= 0) {
    return INTENSITY_COLORS.low;
  }

  const ratio = count / maxCount;

  if (ratio > 2 / 3) {
    return INTENSITY_COLORS.high;
  }

  if (ratio > 1 / 3) {
    return INTENSITY_COLORS.medium;
  }

  return INTENSITY_COLORS.low;
}
