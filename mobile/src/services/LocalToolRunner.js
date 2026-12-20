import { inferenceService } from './InferenceService';
import { logger } from '../utils/logger';

export const MAX_TOOL_SYSTEM_CHARS = 600;
export const MAX_TOOL_PROMPT_CHARS = 1800;
export const DEFAULT_TOOL_MAX_TOKENS = 256;
export const MAX_TOOL_MAX_TOKENS = 512;
export const DEFAULT_TOOL_TEMPERATURE = 0.25;

let activeRunToken = 0;
let activeTaskId = null;
let bridgeResolver = null;
const bridgeListeners = new Set();

export function registerToolRunnerBridge(bridge) {
  bridgeResolver = bridge && typeof bridge === 'object' ? bridge : null;
  bridgeListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Guard against stale subscriber failures.
    }
  });
}

export function getToolRunnerBridge() {
  return bridgeResolver;
}

export function subscribeToolRunnerBridge(listener) {
  if (typeof listener !== 'function') return () => {};
  bridgeListeners.add(listener);
  return () => bridgeListeners.delete(listener);
}

export function clampPromptText(text, maxChars = MAX_TOOL_PROMPT_CHARS) {
  const normalized = String(text ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!normalized || normalized.length <= maxChars) {
    return normalized;
  }
  const safeCap = Math.max(16, maxChars - 1);
  return `${normalized.slice(0, safeCap).trimEnd()}…`;
}

function resolveFallbackText(fallbackFn) {
  if (typeof fallbackFn !== 'function') return '';
  try {
    return String(fallbackFn() ?? '');
  } catch (err) {
    logger.warn('LocalToolRunner', { event: 'fallback_failed', message: err?.message });
    return '';
  }
}

function clampTokens(maxTokens) {
  const parsed = Number(maxTokens);
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_TOOL_MAX_TOKENS;
  return Math.max(32, Math.min(Math.round(parsed), MAX_TOOL_MAX_TOKENS));
}

function clampTemperature(temperature) {
  const parsed = Number(temperature);
  if (!Number.isFinite(parsed)) return DEFAULT_TOOL_TEMPERATURE;
  return Math.min(1.0, Math.max(0, parsed));
}

export async function cancelActiveToolTask() {
  if (!activeTaskId) return false;
  activeRunToken += 1;
  activeTaskId = null;
  try {
    if (typeof inferenceService?.cancel === 'function') {
      return await inferenceService.cancel();
    }
  } catch {
    // Ignore cancellation failures; caller falls back cleanly.
  }
  return false;
}

export function getActiveToolTaskId() {
  return activeTaskId;
}

export async function runLocalToolTask({
  taskId = 'tool-task',
  systemPrompt = '',
  userPrompt = '',
  profileId = 'standard',
  maxTokens = DEFAULT_TOOL_MAX_TOKENS,
  temperature = DEFAULT_TOOL_TEMPERATURE,
  fallbackFn = () => '',
  onToken = null,
  activeModel = undefined,
  ensureLoaded = undefined,
  minOutputChars = 12,
} = {}) {
  const fallbackResult = (reason) => ({
    text: resolveFallbackText(fallbackFn),
    source: 'offline-template',
    reason,
  });

  if (activeTaskId) {
    activeRunToken += 1;
    try {
      await inferenceService?.cancel?.();
    } catch {
      // Proceed cleanly with the latest task.
    }
  }

  const myToken = ++activeRunToken;
  activeTaskId = taskId;

  const isStale = () => myToken !== activeRunToken;

  try {
    const diagnostics = inferenceService?.getDiagnostics?.();
    let isLoaded = Boolean(diagnostics?.isLoaded);

    if (!isLoaded) {
      const resolvedModel =
        activeModel !== undefined
          ? activeModel
          : typeof bridgeResolver?.getActiveModel === 'function'
            ? bridgeResolver.getActiveModel()
            : null;
      const resolvedEnsureLoaded =
        typeof ensureLoaded === 'function'
          ? ensureLoaded
          : typeof bridgeResolver?.ensureActiveModelLoaded === 'function'
            ? bridgeResolver.ensureActiveModelLoaded
            : null;

      if (!resolvedModel) {
        return fallbackResult('no-model');
      }

      if (resolvedEnsureLoaded) {
        const loaded = await resolvedEnsureLoaded(resolvedModel);
        if (isStale()) return fallbackResult('canceled');
        isLoaded = Boolean(loaded || inferenceService?.getDiagnostics?.()?.isLoaded);
      } else if (resolvedModel?.local_uri && typeof inferenceService?.loadModel === 'function') {
        await inferenceService.loadModel(resolvedModel);
        if (isStale()) return fallbackResult('canceled');
        isLoaded = Boolean(inferenceService?.getDiagnostics?.()?.isLoaded);
      }

      if (!isLoaded) {
        return fallbackResult('load-failed');
      }
    }

    const safeSystem = clampPromptText(systemPrompt, MAX_TOOL_SYSTEM_CHARS);
    const safeUser = clampPromptText(userPrompt, MAX_TOOL_PROMPT_CHARS);
    if (!safeUser) {
      return fallbackResult('empty');
    }

    const res = await inferenceService.generate({
      profileId,
      ragContext: safeSystem ? `Tool Task Instructions:\n${safeSystem}` : '',
      userMessage: safeUser,
      maxTokens: clampTokens(maxTokens),
      temperature: clampTemperature(temperature),
      onToken:
        typeof onToken === 'function'
          ? (piece) => {
              if (!isStale()) onToken(piece);
            }
          : null,
    });

    if (isStale() || res?.canceled) {
      return fallbackResult('canceled');
    }

    const text = String(res?.text ?? '').trim();
    if (text.length < minOutputChars) {
      return fallbackResult('empty');
    }

    return {
      text,
      source: 'on-device-ai',
      reason: 'ok',
    };
  } catch (err) {
    if (isStale()) {
      return fallbackResult('canceled');
    }
    const reason = err?.code === 'MODEL_OOM' ? 'oom' : 'error';
    logger.warn('LocalToolRunner', {
      event: 'tool_task_fallback',
      taskId,
      reason,
      code: err?.code || null,
    });
    return fallbackResult(reason);
  } finally {
    if (myToken === activeRunToken) {
      activeTaskId = null;
    }
  }
}
