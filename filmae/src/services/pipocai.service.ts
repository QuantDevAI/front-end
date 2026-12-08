import { api } from '@/services/api';
import { normalizeServiceError, requireApiData } from '@/services/service-error';
import type { ApiEnvelope } from '@/types/api';
import type {
  PipocaiConversationPayload,
  PipocaiGenreRecommendationRequest,
  PipocaiMemoryEntry,
  PipocaiRecommendation,
  SavePipocaiMemoryRequest,
  SendPipocaiMessageRequest,
} from '@/types/pipocai';

const PIPOCAI_ROUTES = {
  conversation: '/pipocai/conversation',
  memories: '/pipocai/memories',
  memory: '/pipocai/memories/{id}',
  favoriteRecommendation: '/pipocai/recommendations/favorite',
  profile: '/pipocai/profile',
  unexpectedRecommendation: '/pipocai/recommendations/unexpected',
  sendMessage: '/pipocai/conversation/messages',
} as const;

function getPipocaiBaseUrl(): string {
  const baseUrl = process.env.EXPO_PUBLIC_PIPOCAI_AI_URL?.trim();
  if (!baseUrl) {
    throw new Error('URL do serviço Python não configurada.');
  }

  return baseUrl.replace(/\/+$/, '');
}

function isPipocaiRecommendation(value: unknown): value is PipocaiRecommendation {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const recommendation = value as Record<string, unknown>;
  return (
    typeof recommendation.compatibilityScore === 'number' &&
    typeof recommendation.movieId === 'string' &&
    typeof recommendation.reason === 'string' &&
    typeof recommendation.title === 'string' &&
    typeof recommendation.year === 'number'
  );
}

function getRecommendationPayload(body: unknown): unknown {
  if (typeof body !== 'object' || body === null || !('data' in body)) {
    return body;
  }

  return body.data;
}

function getHttpErrorMessage(body: unknown, status: number, recommendationName: string): string {
  if (typeof body === 'object' && body !== null && 'detail' in body) {
    const detail = body.detail;
    if (typeof detail === 'string') {
      return detail;
    }
  }

  return `Erro ao carregar ${recommendationName} do Pipocai (HTTP ${status}).`;
}

function getPipocaiHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const apiKey = process.env.EXPO_PUBLIC_PIPOCAI_API_KEY?.trim();

  if (apiKey) {
    headers['X-API-Key'] = apiKey;
  }

  return headers;
}

async function requestRecommendation(
  route: string,
  request: PipocaiGenreRecommendationRequest,
  recommendationName: string,
): Promise<PipocaiRecommendation> {
  const baseUrl = getPipocaiBaseUrl();

  try {
    const response = await fetch(`${baseUrl}${route}`, {
      method: 'POST',
      headers: getPipocaiHeaders(),
      body: JSON.stringify(request),
    });
    const body: unknown = await response.json();

    if (!response.ok) {
      throw new Error(getHttpErrorMessage(body, response.status, recommendationName));
    }

    const payload = getRecommendationPayload(body);
    if (!isPipocaiRecommendation(payload)) {
      throw new Error(`Resposta inválida ao carregar ${recommendationName} do Pipocai.`);
    }

    return payload;
  } catch (error: unknown) {
    if (error instanceof Error) {
      throw error;
    }

    throw new Error(`Não foi possível carregar ${recommendationName} do Pipocai.`);
  }
}

export const pipocaiService = {
  routes: PIPOCAI_ROUTES,

  async getProfileDescription(
    request: PipocaiGenreRecommendationRequest,
  ): Promise<string> {
    const baseUrl = getPipocaiBaseUrl();

    try {
      const response = await fetch(`${baseUrl}${PIPOCAI_ROUTES.profile}`, {
        method: 'POST',
        headers: getPipocaiHeaders(),
        body: JSON.stringify(request),
      });
      const body: unknown = await response.json();

      if (!response.ok) {
        throw new Error(getHttpErrorMessage(body, response.status, 'descrição do perfil'));
      }

      const payload = getRecommendationPayload(body);
      if (
        typeof payload !== 'object' ||
        payload === null ||
        !('description' in payload) ||
        typeof payload.description !== 'string'
      ) {
        throw new Error('Resposta inválida ao carregar a descrição do perfil do Pipocai.');
      }

      return payload.description;
    } catch (error: unknown) {
      if (error instanceof Error) {
        throw error;
      }

      throw new Error('Não foi possível carregar a descrição do perfil do Pipocai.');
    }
  },

  async getConversation(): Promise<PipocaiConversationPayload> {
    // try {
    //   const response = await api.get<ApiEnvelope<PipocaiConversationPayload>>(
    //     PIPOCAI_ROUTES.conversation,
    //   );
    //   return requireApiData(
    //     response.data,
    //     'Resposta inválida ao carregar conversa do Pipocai. Tente novamente em instantes.',
    //   );
    // } catch (error: unknown) {
    //   throw normalizeServiceError(error, 'Não foi possível carregar a conversa com o Pipocai.');
    // }
    return {
      messages: [],
      suggestedPrompts: [
        'Me recomende um filme de ficção científica',
        'Quero um suspense com nota alta',
        'Sugira uma comédia para assistir',
        'Quero um filme de até duas horas',
      ],
    };
  },

  async sendMessage(request: SendPipocaiMessageRequest): Promise<PipocaiConversationPayload> {
    const baseUrl = getPipocaiBaseUrl();

    try {
      const response = await fetch(`${baseUrl}${PIPOCAI_ROUTES.sendMessage}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      });

      const body = await response.json();

      if (!response.ok) {
        throw new Error(
          body?.detail ??
            body?.error?.message ??
            `Erro ao conversar com o Pipocai (HTTP ${response.status}).`,
        );
      }

      const payload = body?.data ?? body;

      if (!Array.isArray(payload?.messages) || !Array.isArray(payload?.suggestedPrompts)) {
        throw new Error('Resposta inválida do serviço Python do Pipocai.');
      }

      return payload as PipocaiConversationPayload;
    } catch (error: unknown) {
      if (error instanceof Error) {
        throw error;
      }

      throw new Error('Não foi possível conversar com o Pipocai.');
    }
  },

  async getFavoriteRecommendation(
    request: PipocaiGenreRecommendationRequest,
  ): Promise<PipocaiRecommendation> {
    return requestRecommendation(
      PIPOCAI_ROUTES.favoriteRecommendation,
      request,
      'recomendação',
    );
  },

  async getUnexpectedRecommendation(
    request: PipocaiGenreRecommendationRequest,
  ): Promise<PipocaiRecommendation> {
    return requestRecommendation(
      PIPOCAI_ROUTES.unexpectedRecommendation,
      request,
      'recomendação fora da curva',
    );
  },

  async getMemories(): Promise<PipocaiMemoryEntry[]> {
    try {
      const response = await api.get<ApiEnvelope<PipocaiMemoryEntry[]>>(PIPOCAI_ROUTES.memories);
      return requireApiData(
        response.data,
        'Resposta inválida ao carregar memória do Pipocai. Tente novamente em instantes.',
      );
    } catch (error: unknown) {
      throw normalizeServiceError(error, 'Não foi possível carregar a memória do Pipocai.');
    }
  },

  async addMemory(request: SavePipocaiMemoryRequest): Promise<PipocaiMemoryEntry[]> {
    try {
      const response = await api.post<ApiEnvelope<PipocaiMemoryEntry[]>>(
        PIPOCAI_ROUTES.memories,
        request,
      );
      return requireApiData(
        response.data,
        'Resposta inválida ao adicionar memória do Pipocai. Tente novamente em instantes.',
      );
    } catch (error: unknown) {
      throw normalizeServiceError(error, 'Não foi possível adicionar esta memória.');
    }
  },

  async updateMemory(
    memoryId: string,
    request: SavePipocaiMemoryRequest,
  ): Promise<PipocaiMemoryEntry[]> {
    try {
      const response = await api.patch<ApiEnvelope<PipocaiMemoryEntry[]>>(
        PIPOCAI_ROUTES.memory.replace('{id}', memoryId),
        request,
      );
      return requireApiData(
        response.data,
        'Resposta inválida ao atualizar memória do Pipocai. Tente novamente em instantes.',
      );
    } catch (error: unknown) {
      throw normalizeServiceError(error, 'Não foi possível atualizar esta memória.');
    }
  },

  async deleteMemory(memoryId: string): Promise<PipocaiMemoryEntry[]> {
    try {
      const response = await api.delete<ApiEnvelope<PipocaiMemoryEntry[]>>(
        PIPOCAI_ROUTES.memory.replace('{id}', memoryId),
      );
      return requireApiData(
        response.data,
        'Resposta inválida ao remover memória do Pipocai. Tente novamente em instantes.',
      );
    } catch (error: unknown) {
      throw normalizeServiceError(error, 'Não foi possível remover esta memória.');
    }
  },
};
