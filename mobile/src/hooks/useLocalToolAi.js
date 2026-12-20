import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'expo-router';

import { inferenceService } from '../services/InferenceService';
import {
  cancelActiveToolTask,
  getToolRunnerBridge,
  runLocalToolTask,
  subscribeToolRunnerBridge,
} from '../services/LocalToolRunner';

export function useLocalToolAi() {
  const router = useRouter();
  const bridge = useSyncExternalStore(
    subscribeToolRunnerBridge,
    getToolRunnerBridge,
    getToolRunnerBridge,
  );
  const mountedRef = useRef(true);
  const runIdRef = useRef(0);

  const [loading, setLoading] = useState(false);
  const [streamText, setStreamText] = useState('');
  const [result, setResult] = useState(null);

  const activeModel = bridge?.activeModel ?? null;
  const ensureActiveModelLoaded = bridge?.ensureActiveModelLoaded;
  const modelLoading = Boolean(bridge?.modelLoading);
  const activeProfileId = bridge?.activeProfileId || 'standard';
  const isModelLoaded = Boolean(inferenceService?.getDiagnostics?.()?.isLoaded);
  const hasModel = Boolean(activeModel || isModelLoaded);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const runTask = useCallback(
    async ({
      taskId,
      systemPrompt = '',
      userPrompt = '',
      profileId = activeProfileId,
      maxTokens,
      temperature,
      fallbackFn,
      minOutputChars,
    }) => {
      const localRunId = ++runIdRef.current;
      setLoading(true);
      setStreamText('');

      let buffered = '';
      const outcome = await runLocalToolTask({
        taskId,
        systemPrompt,
        userPrompt,
        profileId,
        maxTokens,
        temperature,
        fallbackFn,
        minOutputChars,
        activeModel,
        ensureLoaded: ensureActiveModelLoaded,
        onToken: (piece) => {
          buffered += piece;
          if (mountedRef.current && localRunId === runIdRef.current) {
            setStreamText(buffered);
          }
        },
      });

      if (mountedRef.current && localRunId === runIdRef.current) {
        setResult(outcome);
        setStreamText('');
        setLoading(false);
      }
      return outcome;
    },
    [activeModel, activeProfileId, ensureActiveModelLoaded],
  );

  const cancel = useCallback(async () => {
    runIdRef.current += 1;
    setLoading(false);
    setStreamText('');
    await cancelActiveToolTask();
  }, []);

  const clear = useCallback(() => {
    setResult(null);
    setStreamText('');
  }, []);

  const openLibrary = useCallback(() => {
    router.push('/(tabs)/library');
  }, [router]);

  return {
    result,
    streamText,
    loading,
    hasModel,
    modelLoading,
    activeModelName: activeModel?.name || null,
    runTask,
    cancel,
    clear,
    openLibrary,
  };
}
