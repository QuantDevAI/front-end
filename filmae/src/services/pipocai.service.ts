import { api } from '@/services/api';
import { normalizeServiceError, requireApiData } from '@/services/service-error';
import type { ApiEnvelope } from '@/types/api';
import type {
  PipocaiConversationPayload,
  PipocaiMemoryEntry,
  SavePipocaiMemoryRequest,
  SendPipocaiMessageRequest,
} from '@/types/pipocai';

const PIPOCAI_ROUTES = {
  conversation: '/pipocai/conversation',
  memories: '/pipocai/memories',
  memory: '/pipocai/memories/{id}',
  sendMessage: '/pipocai/conversation/messages',
} as const;

const PIPOCAI_AI_URL = process.env.EXPO_PUBLIC_PIPOCAI_AI_URL ?? 'http://127.0.0.1:8000';


export const pipocaiService = {
  routes: PIPOCAI_ROUTES,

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


  async sendMessage(
    request: SendPipocaiMessageRequest,
  ): Promise<PipocaiConversationPayload> {
    const baseUrl = process.env.EXPO_PUBLIC_PIPOCAI_AI_URL;

    if (!baseUrl) {
      throw new Error('URL do serviço Python não configurada.');
    }

    try {
      const response = await fetch(
        `${baseUrl.replace(/\/$/, '')}/pipocai/conversation/messages`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(request),
        },
      );

      const body = await response.json();

      if (!response.ok) {
        throw new Error(
          body?.detail ??
          body?.error?.message ??
          `Erro ao conversar com o Pipocai (HTTP ${response.status}).`,
        );
      }

      const payload = body?.data ?? body;

      if (
        !Array.isArray(payload?.messages) ||
        !Array.isArray(payload?.suggestedPrompts)
      ) {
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
