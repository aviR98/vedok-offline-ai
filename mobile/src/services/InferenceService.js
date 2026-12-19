import { AppState } from 'react-native';
import { initLlama } from 'llama.rn';
import * as Device from 'expo-device';

import { getProfile } from '../config/profiles';
import { getDeviceRamMb } from '../utils/deviceGuard';
import { logger } from '../utils/logger';

export const MAX_TOKENS_CEILING = 1024;
export const DEFAULT_KV_CACHE_TYPE = 'q8_0';
export const DEFAULT_CONTEXT_LENGTH = 4096;
export const DEFAULT_SYSTEM_CHAR_RESERVE = 6000;

function estimateTokens(text) {
  if (!text) return 0;
  return Math.ceil(text.length / 4) + 4;
}

/**
 * Sliding context window that ALWAYS pins the active profile's system prompt
 * (plus optional grounded RAG context) and trims the oldest conversation turns.
 */
export function buildContextMessages({
  profileId = 'standard',
  ragContext = '',
  history = [],
  userMessage,
  maxContextTokens = 2048,
  reserveResponseTokens = 512,
}) {
  const profile = getProfile(profileId);
  const systemText = ragContext ? `${profile.systemPrompt}\n\n${ragContext}` : profile.systemPrompt;

  const pinnedSystem = { role: 'system', content: systemText };
  const budgetTokens = Math.max(256, maxContextTokens - reserveResponseTokens);
  const systemTokens = estimateTokens(systemText);

  const normalizedHistory = Array.isArray(history)
    ? history.filter(
        (m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string',
      )
    : [];

  const latestUser = userMessage ? { role: 'user', content: String(userMessage) } : null;
  const userTokens = latestUser ? estimateTokens(latestUser.content) : 0;
  let remaining = Math.max(0, budgetTokens - systemTokens - userTokens);

  const kept = [];
  for (let i = normalizedHistory.length - 1; i >= 0; i -= 1) {
    const turn = normalizedHistory[i];
    const cost = estimateTokens(turn.content);
    if (cost <= remaining) {
      kept.unshift({ role: turn.role, content: turn.content });
      remaining -= cost;
    } else {
      break;
    }
  }

  return latestUser ? [pinnedSystem, ...kept, latestUser] : [pinnedSystem, ...kept];
}

export class InferenceService {
  constructor(deps = {}) {
    this.initLlamaFn = deps.initLlamaFn || initLlama;
    this.appState = deps.appState || AppState;
    this.nowFn = deps.nowFn || (() => Date.now());
    this.getRamMbFn = deps.getRamMbFn || (() => getDeviceRamMb(Device));

    this.context = null;
    this.activeModel = null;
    this.isGenerating = false;
    this.appStateSubscription = null;
    this.diagnostics = {
      modelId: null,
      quant: null,
      loadTimeMs: null,
      lastTtftMs: null,
      lastTokensPerSec: null,
      lastTokenCount: 0,
      lastPeakRamMb: null,
      contextLength: DEFAULT_CONTEXT_LENGTH,
      kvCacheQuant: DEFAULT_KV_CACHE_TYPE,
      canceledCount: 0,
    };
  }

  attachAppStateListener() {
    if (this.appStateSubscription || !this.appState?.addEventListener) return;
    this.appStateSubscription = this.appState.addEventListener('change', (nextState) => {
      if ((nextState === 'background' || nextState === 'inactive') && this.isGenerating) {
        logger.info('InferenceService', { event: 'appstate_cancel', nextState });
        this.cancel();
      }
    });
  }

  detachAppStateListener() {
    if (this.appStateSubscription?.remove) {
      this.appStateSubscription.remove();
      this.appStateSubscription = null;
    }
  }

  async loadModel(modelRecord) {
    if (!modelRecord?.local_uri) {
      throw new Error('Model record missing local_uri.');
    }
    if (this.activeModel?.id === modelRecord.id && this.context) {
      return this.diagnostics;
    }

    await this.unload();
    this.attachAppStateListener();

    const startMs = this.nowFn();
    const ctxLen = Math.min(
      modelRecord.context_length || DEFAULT_CONTEXT_LENGTH,
      DEFAULT_CONTEXT_LENGTH,
    );
    this.context = await this.initLlamaFn({
      model: modelRecord.local_uri,
      n_ctx: ctxLen,
      cache_type_k: DEFAULT_KV_CACHE_TYPE,
      cache_type_v: DEFAULT_KV_CACHE_TYPE,
      use_mlock: false,
      n_gpu_layers: 0,
    });
    const loadTimeMs = Math.max(1, this.nowFn() - startMs);

    this.activeModel = modelRecord;
    const estPeak = Math.min(
      Math.max(64, Math.round(modelRecord.estimated_ram_mb || 512)),
      this.getRamMbFn(),
    );
    this.diagnostics = {
      ...this.diagnostics,
      modelId: modelRecord.id,
      quant: modelRecord.quant || 'Q4_K_M',
      loadTimeMs,
      contextLength: ctxLen,
      kvCacheQuant: DEFAULT_KV_CACHE_TYPE,
      lastPeakRamMb: estPeak,
    };

    logger.info('InferenceService', { event: 'model_loaded', modelId: modelRecord.id, loadTimeMs });
    return this.diagnostics;
  }

  async generate({
    profileId = 'standard',
    ragContext = '',
    history = [],
    userMessage,
    maxTokens = 512,
    onToken = null,
  }) {
    if (!this.context) {
      throw new Error('No local model loaded.');
    }
    if (this.isGenerating) {
      await this.cancel();
    }

    const cappedTokens = Math.max(1, Math.min(Math.round(maxTokens), MAX_TOKENS_CEILING));
    const messages = buildContextMessages({
      profileId,
      ragContext,
      history,
      userMessage,
      maxContextTokens: this.diagnostics.contextLength || DEFAULT_CONTEXT_LENGTH,
      reserveResponseTokens: cappedTokens,
    });

    this.isGenerating = true;
    const startMs = this.nowFn();
    let firstTokenMs = null;
    let tokenCount = 0;

    try {
      const result = await this.context.completion(
        {
          messages,
          n_predict: cappedTokens,
          temperature: 0.4,
          stop: ['</s>', '<|eot_id|>', '<|im_end|>'],
        },
        (data) => {
          const piece = data?.token || '';
          if (!piece) return;
          if (firstTokenMs === null) {
            firstTokenMs = Math.max(1, this.nowFn() - startMs);
          }
          tokenCount += 1;
          if (onToken) onToken(piece);
        },
      );

      const elapsedMs = Math.max(1, this.nowFn() - startMs);
      const totalTokens = result?.tokens_predicted || tokenCount || 1;
      const ttftMs = firstTokenMs ?? elapsedMs;
      const tokensPerSec = Number(((totalTokens / elapsedMs) * 1000).toFixed(2));
      const peakRamMb = Math.max(
        64,
        Math.round(
          result?.peak_ram_mb ||
            this.diagnostics.lastPeakRamMb ||
            this.activeModel?.estimated_ram_mb ||
            512,
        ),
      );

      this.diagnostics = {
        ...this.diagnostics,
        lastTtftMs: ttftMs,
        lastTokensPerSec: Math.min(tokensPerSec, 500),
        lastTokenCount: totalTokens,
        lastPeakRamMb: peakRamMb,
      };

      return {
        text: result?.text ?? '',
        metrics: {
          ttftMs,
          tokensPerSec: this.diagnostics.lastTokensPerSec,
          tokenCount: totalTokens,
          peakRamMb,
          contextLength: this.diagnostics.contextLength,
        },
      };
    } finally {
      this.isGenerating = false;
    }
  }

  async cancel() {
    if (!this.context || !this.isGenerating) return false;
    this.isGenerating = false;
    this.diagnostics = {
      ...this.diagnostics,
      canceledCount: this.diagnostics.canceledCount + 1,
    };
    try {
      if (typeof this.context.stopCompletion === 'function') {
        await this.context.stopCompletion();
      }
      return true;
    } catch {
      return false;
    }
  }

  async unload() {
    await this.cancel();
    if (this.context && typeof this.context.release === 'function') {
      await this.context.release();
    }
    this.context = null;
    this.activeModel = null;
  }

  getDiagnostics() {
    return {
      ...this.diagnostics,
      isLoaded: Boolean(this.context),
      isGenerating: this.isGenerating,
    };
  }
}

export const inferenceService = new InferenceService();
