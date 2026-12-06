import type { WatchHistoryEntry } from '@/types/dashboard';

export function formatIsoDate(dateIso: string): string {
  const date = new Date(dateIso);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatRating(rating: number | null): string {
  if (rating === null) {
    return 'Sem nota';
  }

  return `${rating.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}/5`;
}

export function formatHistoryMeta(entry: WatchHistoryEntry, prefix = ''): string {
  const date = formatIsoDate(entry.watchedAt);
  const watched = date ? `${prefix}${date}` : '';

  return [entry.year, watched].filter((part) => part !== null && part !== '').join(' • ');
}
