import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '@/services/api';
import { normalizeServiceError, requireApiData } from '@/services/service-error';
import type { ApiEnvelope } from '@/types/api';
import type { DashboardGenreInsight, DashboardPayload, WatchHistoryEntry } from '@/types/dashboard';

const DASHBOARD_ROUTES = {
  dashboard: '/users/me/dashboard',
} as const;
const TOP_GENRES_CACHE_KEY = 'filmae.dashboard.topGenres';

function isDashboardGenreInsight(value: unknown): value is DashboardGenreInsight {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const genreInsight = value as Record<string, unknown>;
  return typeof genreInsight.genre === 'string' && typeof genreInsight.count === 'number';
}

export const dashboardService = {
  routes: DASHBOARD_ROUTES,

  async getCachedTopGenres(): Promise<DashboardGenreInsight[]> {
    const raw = await AsyncStorage.getItem(TOP_GENRES_CACHE_KEY);
    if (!raw) {
      return [];
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every(isDashboardGenreInsight)) {
      return [];
    }

    return parsed;
  },

  async saveTopGenres(topGenres: DashboardGenreInsight[]): Promise<void> {
    await AsyncStorage.setItem(TOP_GENRES_CACHE_KEY, JSON.stringify(topGenres));
  },

  async getDashboard(): Promise<DashboardPayload> {
    try {
      const response = await api.get<ApiEnvelope<DashboardPayload>>(DASHBOARD_ROUTES.dashboard);

      return requireApiData(
        response.data,
        'Resposta inválida ao carregar dashboard. Tente novamente em instantes.',
      );
    } catch (error: unknown) {
      throw normalizeServiceError(error, 'Não foi possível carregar os dados do dashboard.');
    }
  },

  async getWatchHistory(): Promise<WatchHistoryEntry[]> {
    const dashboard = await this.getDashboard();
    return dashboard.historyPreview;
  },
};
