import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import * as Device from 'expo-device';

import { getProfile } from '../config/profiles';
import {
  acknowledgeFirstAidDisclaimer,
  getActiveProfileId,
  getTelemetryOptIn,
  getThemePreference,
  hasAcknowledgedFirstAidDisclaimer,
  setActiveModelId,
  setActiveProfileId,
  setTelemetryOptIn,
  setThemePreference,
} from '../storage/mmkv';
import {
  getActiveInstalledModel,
  listInstalledModels,
  listLifePacks,
  setActiveInstalledModel,
} from '../storage/sqlite';
import { inferenceService } from '../services/InferenceService';
import { modelDownloader } from '../services/ModelDownloader';
import { getDeviceRamMb } from '../utils/deviceGuard';
import { logger } from '../utils/logger';

const AppContext = createContext(null);

export function AppProvider({ children, onThemePreferenceLoaded }) {
  const [bootReady, setBootReady] = useState(false);
  const [installedModels, setInstalledModels] = useState([]);
  const [activeModel, setActiveModel] = useState(null);
  const [installedPacks, setInstalledPacks] = useState([]);
  const [activePackId, setActivePackId] = useState(null);
  const [activeProfileId, setProfileIdState] = useState(() => getActiveProfileId());
  const [telemetryOptIn, setTelemetryState] = useState(() => getTelemetryOptIn());
  const [themePreference, setThemePrefState] = useState(() => getThemePreference());
  const [firstAidAck, setFirstAidAck] = useState(() => hasAcknowledgedFirstAidDisclaimer());
  const [diagnostics, setDiagnostics] = useState(() => inferenceService.getDiagnostics());
  const [modelLoading, setModelLoading] = useState(false);
  const [modelError, setModelError] = useState(null);

  const deviceRamMb = useMemo(() => getDeviceRamMb(Device), []);

  const refreshDiagnostics = useCallback(() => {
    setDiagnostics(inferenceService.getDiagnostics());
  }, []);

  const refreshLocalState = useCallback(async () => {
    const [models, packs, current] = await Promise.all([
      listInstalledModels(),
      listLifePacks(),
      getActiveInstalledModel(),
    ]);
    setInstalledModels(models);
    setInstalledPacks(packs);
    setActiveModel(current);
    return { models, packs, current };
  }, []);

  const ensureActiveModelLoaded = useCallback(
    async (record) => {
      if (!record) return null;
      setModelLoading(true);
      setModelError(null);
      try {
        await inferenceService.loadModel(record);
        refreshDiagnostics();
        return record;
      } catch (err) {
        logger.error('AppContext', { event: 'model_load_failed', id: record.id });
        setModelError(err?.message || 'Failed to load offline model.');
        refreshDiagnostics();
        return null;
      } finally {
        setModelLoading(false);
      }
    },
    [refreshDiagnostics],
  );

  // True offline cold start: reads strictly from local SQLite + MMKV (zero network calls).
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        if (Platform.OS === 'ios') {
          await Promise.allSettled([
            modelDownloader.ensureDirectoryBackupExcluded('model'),
            modelDownloader.ensureDirectoryBackupExcluded('pack'),
          ]);
        }
        const { current } = await refreshLocalState();
        if (mounted && onThemePreferenceLoaded) {
          onThemePreferenceLoaded(getThemePreference());
        }
        if (mounted && current) {
          ensureActiveModelLoaded(current);
        }
      } catch (err) {
        logger.error('AppContext', { event: 'boot_error', message: err?.message });
      } finally {
        if (mounted) setBootReady(true);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [refreshLocalState, ensureActiveModelLoaded, onThemePreferenceLoaded]);

  const selectModel = useCallback(
    async (modelId) => {
      await setActiveInstalledModel(modelId);
      setActiveModelId(modelId);
      const { current } = await refreshLocalState();
      if (current) {
        await ensureActiveModelLoaded(current);
      }
    },
    [refreshLocalState, ensureActiveModelLoaded],
  );

  const switchProfile = useCallback((nextProfileId) => {
    setActiveProfileId(nextProfileId);
    setProfileIdState(nextProfileId);
  }, []);

  const updateTelemetryOptIn = useCallback((enabled) => {
    setTelemetryOptIn(enabled);
    setTelemetryState(Boolean(enabled));
  }, []);

  const updateThemePreference = useCallback(
    (pref) => {
      setThemePreference(pref);
      setThemePrefState(pref);
      if (onThemePreferenceLoaded) onThemePreferenceLoaded(pref);
    },
    [onThemePreferenceLoaded],
  );

  const handleAcknowledgeFirstAid = useCallback(() => {
    acknowledgeFirstAidDisclaimer();
    setFirstAidAck(true);
  }, []);

  const activeProfile = useMemo(() => getProfile(activeProfileId), [activeProfileId]);

  const value = useMemo(
    () => ({
      bootReady,
      deviceRamMb,
      installedModels,
      activeModel,
      modelLoading,
      modelError,
      installedPacks,
      activePackId,
      setActivePackId,
      activeProfileId,
      activeProfile,
      switchProfile,
      telemetryOptIn,
      updateTelemetryOptIn,
      themePreference,
      updateThemePreference,
      firstAidAck,
      acknowledgeFirstAid: handleAcknowledgeFirstAid,
      refreshLocalState,
      selectModel,
      ensureActiveModelLoaded,
      diagnostics,
      refreshDiagnostics,
    }),
    [
      bootReady,
      deviceRamMb,
      installedModels,
      activeModel,
      modelLoading,
      modelError,
      installedPacks,
      activePackId,
      activeProfileId,
      activeProfile,
      switchProfile,
      telemetryOptIn,
      updateTelemetryOptIn,
      themePreference,
      updateThemePreference,
      firstAidAck,
      handleAcknowledgeFirstAid,
      refreshLocalState,
      selectModel,
      ensureActiveModelLoaded,
      diagnostics,
      refreshDiagnostics,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within an AppProvider.');
  }
  return ctx;
}
