import { AppBottomNav } from '@/components/navigation/AppBottomNav';
import { dashboardService } from '@/services/dashboard.service';
import { theme } from '@/theme';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatRating } from '@/utils/dashboard';
import type { DashboardGenreInsight, DashboardKpis } from '@/types/dashboard';
import { genreColor, kpiColor, ratingColor } from '@/utils/intensity';

function formatMinutesAsHours(totalMinutes: number) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (!hours) {
    return `${minutes} min`;
  }

  return `${hours}h ${minutes.toString().padStart(2, '0')}min`;
}

export default function DashboardScreen() {
  const [dashboardData, setDashboardData] = useState<Awaited<
    ReturnType<typeof dashboardService.getDashboard>
  > | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [topGenres, setTopGenres] = useState<DashboardGenreInsight[]>([]);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      setTopGenres(await dashboardService.getCachedTopGenres());
    } catch (error: unknown) {
      console.error('Não foi possível acessar os gêneros salvos da dashboard:', error);
    }

    try {
      const result = await dashboardService.getDashboard();
      setDashboardData(result);
      setTopGenres(result.topGenres);

      try {
        await dashboardService.saveTopGenres(result.topGenres);
      } catch (error: unknown) {
        console.error('Não foi possível salvar os gêneros da dashboard:', error);
      }
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Não foi possível carregar seu dashboard.';
      setErrorMessage(message);
      setDashboardData(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadDashboard();
    }, 0);

    return () => {
      clearTimeout(timer);
    };
  }, [loadDashboard]);

  const overviewCards = useMemo(() => {
    const kpis = dashboardData?.kpis;

    const card = (
      label: string,
      key: keyof DashboardKpis,
      format: (value: number) => string = String,
    ) => {
      const value = kpis?.[key] ?? 0;

      return { color: kpiColor(key, value), label, value: format(value) };
    };

    return [
      card('Filmes assistidos', 'watchedCount'),
      card('Tempo assistido', 'totalMinutesWatched', formatMinutesAsHours),
      card('Favoritos', 'favoriteCount'),
      card('Quero rever', 'rewatchCount'),
      card('Filmes avaliados', 'ratedCount'),
      card('Na watchlist', 'watchlistCount'),
    ];
  }, [dashboardData]);
  const maxGenreCount = Math.max(0, ...topGenres.map((genre) => genre.count));
  const topRated = dashboardData?.topRated ?? [];

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.back()}
            style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          >
            <MaterialIcons color={theme.colors.text} name="arrow-back" size={20} />
          </Pressable>

          <View style={styles.headerText}>
            <Text style={styles.title}>Dashboard</Text>
            <Text style={styles.subtitle}>Seu perfil cinematográfico</Text>
          </View>
        </View>

        {isLoading ? (
          <View style={styles.centerState}>
            <ActivityIndicator color={theme.colors.primary} />
            <Text style={styles.stateText}>Carregando dashboard...</Text>
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {errorMessage ? (
              <View style={styles.warningBanner}>
                <Text accessibilityLiveRegion="polite" style={styles.warningText}>
                  {errorMessage}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void loadDashboard()}
                  style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
                >
                  <Text style={styles.retryButtonText}>Atualizar</Text>
                </Pressable>
              </View>
            ) : null}

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Visão geral</Text>
              <View style={styles.kpiGrid}>
                {overviewCards.map((card) => (
                  <View key={card.label} style={styles.kpiCard}>
                    <Text style={[styles.kpiValue, { color: card.color }]}>{card.value}</Text>
                    <Text style={styles.kpiLabel}>{card.label}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Gêneros mais assistidos</Text>
              {topGenres.length ? (
                topGenres.map((genre) => (
                  <View key={genre.genre} style={styles.genreRow}>
                    <Text style={styles.genreName}>{genre.genre}</Text>
                    <Text
                      style={[styles.genreCount, { color: genreColor(genre.count, maxGenreCount) }]}
                    >
                      {genre.count}
                    </Text>
                  </View>
                ))
              ) : (
                <Text style={styles.helpText}>Sem dados de gênero disponíveis.</Text>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Top 10 por avaliação</Text>

              {topRated.length ? (
                topRated.map((movie, index) => (
                  <Pressable
                    key={movie.movieId}
                    accessibilityRole="button"
                    onPress={() =>
                      router.push({
                        pathname: '/filme/[id]',
                        params: { id: movie.movieId },
                      })
                    }
                    style={({ pressed }) => [styles.historyItem, pressed && styles.pressed]}
                  >
                    <Text style={styles.rankNumber}>{index + 1}</Text>
                    <View style={styles.historyText}>
                      <Text style={styles.historyTitle}>{movie.title}</Text>
                      {movie.year !== null ? (
                        <Text style={styles.historyMeta}>{movie.year}</Text>
                      ) : null}
                    </View>
                    <Text style={[styles.historyRating, { color: ratingColor(movie.rating) }]}>
                      {formatRating(movie.rating)}
                    </Text>
                  </Pressable>
                ))
              ) : (
                <Text style={styles.helpText}>Você ainda não avaliou nenhum filme.</Text>
              )}
            </View>
          </ScrollView>
        )}

        <AppBottomNav activeTab="profile" />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.warmBackground,
  },
  container: {
    flex: 1,
    backgroundColor: theme.colors.warmBackground,
  },
  header: {
    paddingHorizontal: theme.spacing.xxl,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.warmSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  title: {
    color: theme.colors.text,
    fontSize: 20,
    fontWeight: theme.fontWeights.bold,
  },
  subtitle: {
    color: theme.colors.creamMuted,
    fontSize: theme.fontSizes.small,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.xxl,
  },
  stateText: {
    marginTop: theme.spacing.sm,
    color: theme.colors.textMuted,
    fontSize: theme.fontSizes.body,
    textAlign: 'center',
  },
  errorText: {
    color: theme.colors.danger,
    fontSize: theme.fontSizes.body,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: theme.spacing.lg,
    height: 44,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.borderStrong,
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryButtonText: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.body,
    fontWeight: theme.fontWeights.semiBold,
  },
  warningBanner: {
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 114, 0.45)',
    backgroundColor: 'rgba(255, 107, 114, 0.1)',
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  warningText: {
    color: theme.colors.cream,
    fontSize: theme.fontSizes.small,
    lineHeight: 18,
    textAlign: 'center',
  },
  scrollContent: {
    paddingHorizontal: theme.spacing.xxl,
    paddingBottom: theme.spacing.xl,
    gap: theme.spacing.sm,
  },
  card: {
    borderRadius: theme.radii.xl,
    borderWidth: 1,
    borderColor: theme.colors.warmBorder,
    backgroundColor: theme.colors.warmSurface,
    padding: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.body,
    fontWeight: theme.fontWeights.semiBold,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  kpiCard: {
    minWidth: '47%',
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.prototypeBorder,
    backgroundColor: theme.colors.prototypeSurface,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  kpiValue: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: theme.fontWeights.bold,
  },
  kpiLabel: {
    marginTop: 2,
    color: theme.colors.creamMuted,
    fontSize: theme.fontSizes.small,
  },
  helpText: {
    color: theme.colors.creamMuted,
    fontSize: theme.fontSizes.small,
  },
  genreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.prototypeBorder,
    backgroundColor: theme.colors.prototypeSurface,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  genreName: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.small,
  },
  genreCount: {
    color: theme.colors.primary,
    fontSize: theme.fontSizes.small,
    fontWeight: theme.fontWeights.semiBold,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionAction: {
    color: theme.colors.primary,
    fontSize: theme.fontSizes.small,
    fontWeight: theme.fontWeights.semiBold,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.prototypeBorder,
    backgroundColor: theme.colors.prototypeSurface,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  historyText: {
    flex: 1,
  },
  historyTitle: {
    color: theme.colors.text,
    fontSize: theme.fontSizes.small,
    fontWeight: theme.fontWeights.semiBold,
  },
  historyMeta: {
    marginTop: 2,
    color: theme.colors.creamMuted,
    fontSize: theme.fontSizes.caption,
  },
  historyRating: {
    color: theme.colors.rating,
    fontSize: theme.fontSizes.small,
    fontWeight: theme.fontWeights.semiBold,
  },
  rankNumber: {
    width: 20,
    textAlign: 'center',
    color: theme.colors.creamMuted,
    fontSize: theme.fontSizes.small,
    fontWeight: theme.fontWeights.bold,
  },
  pressed: {
    opacity: theme.opacity.pressed,
  },
});
