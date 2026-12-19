import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import * as Device from 'expo-device';

import { getProfile, PROFILE_IDS } from '../config/profiles';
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
  deleteInstalledModel,
  deleteLifePack,
  electFallbackActiveModel,
  getActiveInstalledModel,
  getInstalledModelById,
  getLifePackById,
  listInstalledModels,
  listLifePacks,
  setActiveInstalledModel,
} from '../storage/sqlite';
import { inferenceService } from '../services/InferenceService';
import { buildArtifactPaths, modelDownloader } from '../services/ModelDownloader';
import { storageManager } from '../services/StorageManager';
import { getDeviceRamMb } from '../utils/deviceGuard';
import { logger } from '../utils/logger';
import { getPinStatus, verifyKidPin } from '../utils/securePin';

const AppContext = createContext(null);

export async function performSwitchProfileGuard({
  activeProfileId,
  nextProfileId,
  pin,
  getPinStatusFn = getPinStatus,
  verifyKidPinFn = verifyKidPin,
}) {
  if (activeProfileId === PROFILE_IDS.KID && nextProfileId !== PROFILE_IDS.KID) {
    const status = await getPinStatusFn();
    if (status.state !== 'empty') {
      if (status.corrupt) {
        return { ok: false, reason: 'corrupt', remainingMs: 0, attemptsLeft: 0 };
      }
      return verifyKidPinFn(pin);
    }
  }
  return { ok: true, reason: null, remainingMs: 0, attemptsLeft: 0 };
}

export async function performDeleteArtifact({
  id,
  kind = 'model',
  installedModels = [],
  installedPacks = [],
  activeModel = null,
  activePackId = null,
  deps = {},
}) {
  const {
    getModelById = getInstalledModelById,
    getPackById = getLifePackById,
    unloadModel = () => inferenceService.unload(),
    isModelLoaded = (modelId) => inferenceService.activeModel?.id === modelId,
    deleteFile = (uri) => storageManager.safeDeleteFile(uri),
    sweepOrphans = () => storageManager.sweepOrphanTempFiles(),
    removeModelRow = deleteInstalledModel,
    removePackRow = deleteLifePack,
    electFallback = electFallbackActiveModel,
    saveActiveModelId = setActiveModelId,
    setPackIdState = null,
    refreshState = async () => ({ models: [], packs: [], current: null }),
    loadFallback = async () => null,
    pathsForArtifact = buildArtifactPaths,
  } = deps;

  const isPack = kind === 'pack';
  const record = isPack
    ? installedPacks.find((p) => p.id === id) || (await getPackById(id))
    : installedModels.find((m) => m.id === id) || (await getModelById(id));

  const wasActiveModel = !isPack && (activeModel?.id === id || isModelLoaded(id));
  if (wasActiveModel) {
    await unloadModel();
  }

  let freedBytes = 0;
  if (record?.local_uri) {
    const mainDel = await deleteFile(record.local_uri);
    freedBytes += mainDel.freedBytes || 0;
  }

  try {
    const { tmpUri } = pathsForArtifact(id, kind);
    const tmpDel = await deleteFile(tmpUri);
    freedBytes += tmpDel.freedBytes || 0;
  } catch (err) {
    logger.warn('AppContext', { event: 'tmp_path_cleanup_skipped', id, message: err?.message });
  }

  const sweep = await sweepOrphans();
  freedBytes += sweep?.freedBytes || 0;

  let fallbackModel = null;
  if (isPack) {
    await removePackRow(id);
    if (activePackId === id && setPackIdState) {
      setPackIdState(null);
    }
  } else {
    await removeModelRow(id);
    fallbackModel = await electFallback();
    saveActiveModelId(fallbackModel?.id || null);
  }

  await refreshState();

  if (!isPack && wasActiveModel && fallbackModel) {
    await loadFallback(fallbackModel);
  }

  return {
    ok: true,
    deletedId: id,
    kind,
    wasActive: wasActiveModel,
    fallbackModel,
    freedBytes,
    orphansRemoved: sweep?.deletedCount || 0,
  };
}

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
  const [backupExclusionStatus, setBackupExclusionStatus] = useState({
    ok: true,
    failedKinds: [],
  });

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
          const kinds = ['model', 'pack'];
          const results = await Promise.allSettled(
            kinds.map((kind) => modelDownloader.ensureDirectoryBackupExcluded(kind)),
          );
          const failedKinds = [];
          results.forEach((res, idx) => {
            if (res.status === 'rejected' || res.value === false) {
              failedKinds.push(kinds[idx]);
              logger.error('AppContext', {
                event: 'backup_exclusion_failed',
                kind: kinds[idx],
                reason: res.status === 'rejected' ? res.reason?.message : 'returned_false',
              });
            }
          });
          if (mounted) {
            setBackupExclusionStatus({ ok: failedKinds.length === 0, failedKinds });
          }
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

  const deleteArtifact = useCallback(
    async ({ id, kind = 'model' }) =>
      performDeleteArtifact({
        id,
        kind,
        installedModels,
        installedPacks,
        activeModel,
        activePackId,
        deps: {
          setPackIdState: setActivePackId,
          refreshState: refreshLocalState,
          loadFallback: ensureActiveModelLoaded,
        },
      }),
    [
      installedModels,
      installedPacks,
      activeModel,
      activePackId,
      refreshLocalState,
      ensureActiveModelLoaded,
    ],
  );

  const switchProfile = useCallback(
    async (nextProfileId, { pin } = {}) => {
      const check = await performSwitchProfileGuard({
        activeProfileId,
        nextProfileId,
        pin,
      });
      if (!check.ok) {
        return check;
      }
      setActiveProfileId(nextProfileId);
      setProfileIdState(nextProfileId);
      return { ok: true, reason: null, remainingMs: 0, attemptsLeft: 0 };
    },
    [activeProfileId],
  );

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
      backupExclusionStatus,
      refreshLocalState,
      selectModel,
      deleteArtifact,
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
      backupExclusionStatus,
      refreshLocalState,
      selectModel,
      deleteArtifact,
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
