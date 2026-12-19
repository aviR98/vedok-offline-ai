import {
  buildContextMessages,
  classifyInferenceError,
  getStopTokensForModel,
  InferenceService,
  MAX_TOKENS_CEILING,
} from '../src/services/InferenceService';
import { PROFILES } from '../src/config/profiles';

describe('InferenceService', () => {
  it('pins the active profile system prompt and trims oldest turns', () => {
    const history = Array.from({ length: 20 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: `Turn ${i} ` + 'x'.repeat(300),
    }));
    const messages = buildContextMessages({
      profileId: 'kid',
      ragContext: 'Verified snippet here',
      history,
      userMessage: 'Latest question?',
      maxContextTokens: 800,
      reserveResponseTokens: 200,
    });
    expect(messages[0].role).toBe('system');
    expect(messages[0].content).toContain(PROFILES.kid.systemPrompt);
    expect(messages[0].content).toContain('Verified snippet here');
    expect(messages[messages.length - 1]).toEqual({ role: 'user', content: 'Latest question?' });
    expect(messages.length).toBeLessThan(history.length + 2);
    expect(messages[1].content).not.toContain('Turn 0 ');
  });

  it('caps n_predict at MAX_TOKENS_CEILING, uses q8_0 KV cache, omits missing peak_ram_mb, and sets truncated', async () => {
    let capturedInit = null;
    let capturedCompletion = null;
    const mockCtx = {
      completion: jest.fn(async (params, onToken) => {
        capturedCompletion = params;
        onToken({ token: 'Hello' });
        onToken({ token: ' world' });
        return { text: 'Hello world', tokens_predicted: 2, stopped_eos: true };
      }),
      stopCompletion: jest.fn(async () => {}),
      release: jest.fn(async () => {}),
    };
    let time = 1000;
    const service = new InferenceService({
      initLlamaFn: async (opts) => {
        capturedInit = opts;
        return mockCtx;
      },
      appState: { addEventListener: jest.fn(() => ({ remove: jest.fn() })) },
      nowFn: () => (time += 50),
      getRamMbFn: () => 4096,
    });

    await service.loadModel({
      id: 'gemma-2b-q4',
      family: 'gemma',
      local_uri: 'file:///models/m1.gguf',
      quant: 'Q4_K_M',
      estimated_ram_mb: 1400,
      context_length: 4096,
    });
    expect(capturedInit.cache_type_k).toBe('q8_0');
    expect(capturedInit.cache_type_v).toBe('q8_0');

    service.setGenerationParams({ temperature: 0.7, topP: 0.85, topK: 30, repeatPenalty: 1.15 });
    const res = await service.generate({
      profileId: 'standard',
      userMessage: 'Hi',
      maxTokens: 9999,
    });
    expect(capturedCompletion.n_predict).toBe(MAX_TOKENS_CEILING);
    expect(capturedCompletion.temperature).toBe(0.7);
    expect(capturedCompletion.top_p).toBe(0.85);
    expect(capturedCompletion.top_k).toBe(30);
    expect(capturedCompletion.repeat_penalty).toBe(1.15);
    expect(capturedCompletion.stop).toContain('<end_of_turn>');
    expect(res.text).toBe('Hello world');
    expect(res.truncated).toBe(false);
    expect(res.metrics.peakRamMb).toBeNull();
    expect(service.getDiagnostics().lastPeakRamMb).toBeNull();
  });

  it('merges per-family stop tokens cleanly', () => {
    expect(getStopTokensForModel({ family: 'gemma' })).toContain('<end_of_turn>');
    expect(getStopTokensForModel({ family: 'phi-3' })).toContain('<|end|>');
    expect(getStopTokensForModel({ family: 'qwen2.5' })).toContain('<|endoftext|>');
    expect(getStopTokensForModel({ id: 'phi-mini' }, ['<custom>'])).toEqual(
      expect.arrayContaining(['<|end|>', '<custom>', '<|im_end|>']),
    );
  });

  it('exposes truncated: true when completion hits token limit', async () => {
    const service = new InferenceService({
      initLlamaFn: async () => ({
        completion: jest.fn(async () => ({
          text: 'Cut off text',
          tokens_predicted: 128,
          stopped_limit: true,
          stopped_eos: false,
        })),
        stopCompletion: jest.fn(async () => {}),
        release: jest.fn(async () => {}),
      }),
      appState: { addEventListener: jest.fn(() => ({ remove: jest.fn() })) },
      nowFn: () => Date.now(),
      getRamMbFn: () => 4096,
    });
    await service.loadModel({ id: 'm1', local_uri: 'file:///models/m1.gguf' });
    const res = await service.generate({ userMessage: 'Write essay', maxTokens: 128 });
    expect(res.truncated).toBe(true);
    expect(res.canceled).toBe(false);
  });

  it('classifies OOM and corrupt GGUF errors', () => {
    expect(classifyInferenceError(new Error('llama_init: out of memory')).code).toBe('MODEL_OOM');
    expect(classifyInferenceError(new Error('invalid magic bytes in gguf')).code).toBe(
      'MODEL_CORRUPT',
    );
  });

  it('clears context and activeModel in finally even when release() throws', async () => {
    const release = jest.fn(async () => {
      throw new Error('native release crash');
    });
    const service = new InferenceService({
      initLlamaFn: async () => ({
        completion: jest.fn(),
        stopCompletion: jest.fn(async () => {}),
        release,
      }),
      appState: { addEventListener: jest.fn(() => ({ remove: jest.fn() })) },
    });

    await service.loadModel({ id: 'm1', local_uri: 'file:///models/m1.gguf' });
    await expect(service.unload()).resolves.toBeUndefined();
    expect(release).toHaveBeenCalledTimes(1);
    expect(service.context).toBeNull();
    expect(service.activeModel).toBeNull();
    expect(service.getDiagnostics().isLoaded).toBe(false);
  });

  it('cancels generation when AppState moves to background and marks canceled', async () => {
    let changeHandler = null;
    const stopCompletion = jest.fn(async () => {});
    const service = new InferenceService({
      initLlamaFn: async () => ({
        completion: jest.fn(
          () =>
            new Promise((resolve) => {
              setTimeout(() => resolve({ text: 'done', tokens_predicted: 1 }), 20);
            }),
        ),
        stopCompletion,
        release: jest.fn(async () => {}),
      }),
      appState: {
        addEventListener: jest.fn((_evt, cb) => {
          changeHandler = cb;
          return { remove: jest.fn() };
        }),
      },
      nowFn: () => Date.now(),
      getRamMbFn: () => 4096,
    });

    await service.loadModel({
      id: 'm1',
      local_uri: 'file:///models/m1.gguf',
      estimated_ram_mb: 1400,
    });
    const genPromise = service.generate({ userMessage: 'Long query' });
    changeHandler('background');
    const res = await genPromise;
    expect(stopCompletion).toHaveBeenCalledTimes(1);
    expect(service.getDiagnostics().canceledCount).toBe(1);
    expect(res.canceled).toBe(true);
    expect(res.truncated).toBe(false);
  });
});
