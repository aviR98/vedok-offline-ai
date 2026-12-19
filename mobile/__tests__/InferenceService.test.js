import {
  buildContextMessages,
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

  it('caps n_predict at MAX_TOKENS_CEILING and uses q8_0 KV cache', async () => {
    let capturedInit = null;
    let capturedCompletion = null;
    const mockCtx = {
      completion: jest.fn(async (params, onToken) => {
        capturedCompletion = params;
        onToken({ token: 'Hello' });
        onToken({ token: ' world' });
        return { text: 'Hello world', tokens_predicted: 2 };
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
      id: 'm1',
      local_uri: 'file:///models/m1.gguf',
      quant: 'Q4_K_M',
      estimated_ram_mb: 1400,
      context_length: 4096,
    });
    expect(capturedInit.cache_type_k).toBe('q8_0');
    expect(capturedInit.cache_type_v).toBe('q8_0');

    const res = await service.generate({
      profileId: 'standard',
      userMessage: 'Hi',
      maxTokens: 9999,
    });
    expect(capturedCompletion.n_predict).toBe(MAX_TOKENS_CEILING);
    expect(res.text).toBe('Hello world');
    expect(service.getDiagnostics().lastTtftMs).toBeGreaterThan(0);
    expect(service.getDiagnostics().lastTokensPerSec).toBeGreaterThan(0);
  });

  it('cancels generation when AppState moves to background', async () => {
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

    await service.loadModel({ id: 'm1', local_uri: 'file:///models/m1.gguf', estimated_ram_mb: 1400 });
    const genPromise = service.generate({ userMessage: 'Long query' });
    changeHandler('background');
    await genPromise;
    expect(stopCompletion).toHaveBeenCalledTimes(1);
    expect(service.getDiagnostics().canceledCount).toBe(1);
  });
});
