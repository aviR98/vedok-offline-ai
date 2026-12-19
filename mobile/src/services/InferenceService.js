import { AppState } from 'react-native';
import { initLlama } from 'llama.rn';
import * as Device from 'expo-device';

import { getProfile } from '../config/profiles';
import { getDeviceRamMb } from '../utils/deviceGuard';
import { logger } from '../utils/logger';

export const MAX_TOKENS_CEILING = 2048;
export const DEFAULT_MAX_TOKENS = 768;
export const DEFAULT_KV_CACHE_TYPE = 'q8_0';
export const DEFAULT_CONTEXT_LENGTH = 4096;
export const DEFAULT_SYSTEM_CHAR_RESERVE = 6000;

export const BASE_STOP_TOKENS = Object.freeze(['</s>', '<|eot_id|>', '<|im_end|>']);

export const DEFAULT_GENERATION_PARAMS = Object.freeze({
  temperature: 0.4,
  topP: 0.9,
  topK: 40,
  repeatPenalty: 1.1,
  maxTokens: DEFAULT_MAX_TOKENS,
});

export const GENERATION_PRESETS = Object.freeze({
  precise: Object.freeze({
    id: 'precise',
    label: 'Precise',
    description: 'Focused, factual replies with low randomness.',
    temperature: 0.15,
    topP: 0.85,
    topK: 20,
    repeatPenalty: 1.15,
    maxTokens: 512,
  }),
  balanced: Object.freeze({
    id: 'balanced',
    label: 'Balanced',
    description: 'Everyday clarity for chat, summaries, and checklists.',
    ...DEFAULT_GENERATION_PARAMS,
  }),
  detailed: Object.freeze({
    id: 'detailed',
    label: 'Long-Form',
    description: 'More room for study guides and step-by-step plans.',
    temperature: 0.5,
    topP: 0.92,
    topK: 40,
    repeatPenalty: 1.08,
    maxTokens: 1536,
  }),
  creative: Object.freeze({
    id: 'creative',
    label: 'Creative',
    description: 'More varied phrasing for stories and brainstorming.',
    temperature: 0.8,
    topP: 0.95,
    topK: 60,
    repeatPenalty: 1.05,
    maxTokens: 1024,
  }),
});

export function getStopTokensForModel(modelRecord, extraStops = []) {
  const tokens = new Set(BASE_STOP_TOKENS);
  const tag =
    `${modelRecord?.family || ''} ${modelRecord?.id || ''} ${modelRecord?.name || ''}`.toLowerCase();

  if (tag.includes('gemma')) {
    tokens.add('<end_of_turn>');
  }
  if (tag.includes('phi')) {
    tokens.add('<|end|>');
    tokens.add('<|endoftext|>');
  }
  if (tag.includes('qwen')) {
    tokens.add('<|endoftext|>');
    tokens.add('<|im_end|>');
  }
  if (tag.includes('llama')) {
    tokens.add('<|end_of_text|>');
    tokens.add('<|eot_id|>');
  }
  if (Array.isArray(extraStops)) {
    extraStops.forEach((tok) => {
      if (typeof tok === 'string' && tok.length > 0) tokens.add(tok);
    });
  }
  return Array.from(tokens);
}

export function classifyInferenceError(err) {
  const raw = String(err?.message || err || '');
  if (
    /\b(oom|out of memory|cannot allocate|enomem|bad_alloc|memory limit|metal.*memory|alloc failed)\b/i.test(
      raw,
    )
  ) {
    const classified = new Error(
      'Not enough free memory to run this model. Try a smaller model or lower context to 2048.',
    );
    classified.code = 'MODEL_OOM';
    classified.cause = err;
    return classified;
  }
  if (
    /\b(corrupt|invalid magic|magic|failed to load model|truncated|unexpected eof|malformed|gguf.*invalid|bad file|checksum)\b/i.test(
      raw,
    )
  ) {
    const classified = new Error(
      'The model file appears damaged or incomplete. Verify SHA-256 or re-download it.',
    );
    classified.code = 'MODEL_CORRUPT';
    classified.cause = err;
    return classified;
  }
  if (err instanceof Error) {
    if (!err.code) err.code = 'MODEL_LOAD_FAILED';
    return err;
  }
  const fallback = new Error(raw || 'Inference failed.');
  fallback.code = 'MODEL_LOAD_FAILED';
  return fallback;
}

function estimateTokens(text) {
  if (!text) return 0;
  return Math.ceil(text.length / 4) + 4;
}

function clampNumber(val, min, max, fallback) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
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
    this.canceledCurrentRun = false;
    this.appStateSubscription = null;
    this.generationParams = { ...DEFAULT_GENERATION_PARAMS };
    this.diagnostics = {
      modelId: null,
      quant: null,
      loadTimeMs: null,
      lastTtftMs: null,
      lastTokensPerSec: null,
      lastTokenCount: 0,
      lastPeakRamMb: null,
      lastErrorCode: null,
      contextLength: DEFAULT_CONTEXT_LENGTH,
      kvCacheQuant: DEFAULT_KV_CACHE_TYPE,
      canceledCount: 0,
    };
  }

  setGenerationParams(params = {}) {
    this.generationParams = {
      temperature: clampNumber(params.temperature, 0, 1.5, this.generationParams.temperature),
      topP: clampNumber(params.topP, 0.1, 1.0, this.generationParams.topP),
      topK: Math.round(clampNumber(params.topK, 1, 128, this.generationParams.topK)),
      repeatPenalty: clampNumber(
        params.repeatPenalty,
        0.9,
        1.5,
        this.generationParams.repeatPenalty,
      ),
      maxTokens: Math.round(
        clampNumber(params.maxTokens, 64, MAX_TOKENS_CEILING, this.generationParams.maxTokens),
      ),
    };
    return { ...this.generationParams };
  }

  getGenerationParams() {
    return { ...this.generationParams };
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

  async loadModel(modelRecord, { contextLength = null } = {}) {
    if (!modelRecord?.local_uri) {
      throw new Error('Model record missing local_uri.');
    }
    const targetCtx = Math.min(
      contextLength || modelRecord.context_length || DEFAULT_CONTEXT_LENGTH,
      DEFAULT_CONTEXT_LENGTH,
    );
    if (
      this.activeModel?.id === modelRecord.id &&
      this.context &&
      this.diagnostics.contextLength === targetCtx
    ) {
      return this.diagnostics;
    }

    await this.unload();
    this.attachAppStateListener();

    const startMs = this.nowFn();
    try {
      this.context = await this.initLlamaFn({
        model: modelRecord.local_uri,
        n_ctx: targetCtx,
        cache_type_k: DEFAULT_KV_CACHE_TYPE,
        cache_type_v: DEFAULT_KV_CACHE_TYPE,
        use_mlock: false,
        n_gpu_layers: 0,
      });
    } catch (err) {
      this.context = null;
      this.activeModel = null;
      const classified = classifyInferenceError(err);
      this.diagnostics = { ...this.diagnostics, lastErrorCode: classified.code };
      logger.error('InferenceService', {
        event: 'model_load_failed',
        modelId: modelRecord.id,
        code: classified.code,
      });
      throw classified;
    }

    const loadTimeMs = Math.max(1, this.nowFn() - startMs);
    this.activeModel = modelRecord;
    this.diagnostics = {
      ...this.diagnostics,
      modelId: modelRecord.id,
      quant: modelRecord.quant || 'Q4_K_M',
      loadTimeMs,
      contextLength: targetCtx,
      kvCacheQuant: DEFAULT_KV_CACHE_TYPE,
      lastPeakRamMb: null,
      lastErrorCode: null,
    };

    logger.info('InferenceService', { event: 'model_loaded', modelId: modelRecord.id, loadTimeMs });
    return this.diagnostics;
  }

  async generate({
    profileId = 'standard',
    ragContext = '',
    history = [],
    userMessage,
    maxTokens = this.generationParams.maxTokens,
    temperature = this.generationParams.temperature,
    topP = this.generationParams.topP,
    topK = this.generationParams.topK,
    repeatPenalty = this.generationParams.repeatPenalty,
    stop = null,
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
      reserveResponseTokens: Math.min(
        cappedTokens,
        Math.floor((this.diagnostics.contextLength || DEFAULT_CONTEXT_LENGTH) / 2),
      ),
    });
    const stopTokens = getStopTokensForModel(this.activeModel, stop);

    this.isGenerating = true;
    this.canceledCurrentRun = false;
    const startMs = this.nowFn();
    let firstTokenMs = null;
    let tokenCount = 0;

    try {
      const result = await this.context.completion(
        {
          messages,
          n_predict: cappedTokens,
          temperature: clampNumber(temperature, 0, 1.5, DEFAULT_GENERATION_PARAMS.temperature),
          top_p: clampNumber(topP, 0.1, 1.0, DEFAULT_GENERATION_PARAMS.topP),
          top_k: Math.round(clampNumber(topK, 1, 128, DEFAULT_GENERATION_PARAMS.topK)),
          repeat_penalty: clampNumber(
            repeatPenalty,
            0.9,
            1.5,
            DEFAULT_GENERATION_PARAMS.repeatPenalty,
          ),
          stop: stopTokens,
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
      const rawPeak = Number(result?.peak_ram_mb);
      const peakRamMb =
        Number.isFinite(rawPeak) && rawPeak >= 64 && rawPeak <= 65_536 ? Math.round(rawPeak) : null;
      const canceled = this.canceledCurrentRun;
      const truncated =
        !canceled &&
        (result?.stopped_limit === true ||
          result?.truncated === true ||
          (result?.stopped_eos !== true &&
            result?.stopped_word !== true &&
            totalTokens >= cappedTokens));

      this.diagnostics = {
        ...this.diagnostics,
        lastTtftMs: ttftMs,
        lastTokensPerSec: Math.min(tokensPerSec, 500),
        lastTokenCount: totalTokens,
        lastPeakRamMb: peakRamMb,
        lastErrorCode: null,
      };

      return {
        text: result?.text ?? '',
        truncated,
        canceled,
        metrics: {
          ttftMs,
          tokensPerSec: this.diagnostics.lastTokensPerSec,
          tokenCount: totalTokens,
          peakRamMb,
          contextLength: this.diagnostics.contextLength,
          truncated,
          canceled,
        },
      };
    } catch (err) {
      const classified = classifyInferenceError(err);
      this.diagnostics = { ...this.diagnostics, lastErrorCode: classified.code };
      throw classified;
    } finally {
      this.isGenerating = false;
    }
  }

  async cancel() {
    if (!this.context || !this.isGenerating) return false;
    this.isGenerating = false;
    this.canceledCurrentRun = true;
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
    const ctx = this.context;
    try {
      if (ctx && typeof ctx.release === 'function') {
        await ctx.release();
      }
    } catch (err) {
      logger.warn('InferenceService', { event: 'release_failed', message: err?.message });
    } finally {
      this.context = null;
      this.activeModel = null;
    }
  }

  getDiagnostics() {
    return {
      ...this.diagnostics,
      generationParams: { ...this.generationParams },
      isLoaded: Boolean(this.context),
      isGenerating: this.isGenerating,
    };
  }
}

export const inferenceService = new InferenceService();
