import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, Platform } from 'react-native';
import * as Device from 'expo-device';

import { getProfile, PROFILE_IDS } from '../config/profiles';
import {
  acknowledgeFirstAidDisclaimer,
  getActivePersonaId,
  getActiveProfileId,
  getAppLockEnabled,
  getFontScaleOverride,
  getHighContrastPref,
  getLastBackupAt,
  getMemoryEnabled,
  getTelemetryOptIn,
  getThemePreference,
  hasAcknowledgedFirstAidDisclaimer,
  setActiveModelId,
  setActivePersonaId,
  setActiveProfileId,
  setAppLockEnabled,
  setFontScaleOverride,
  setHighContrastPref,
  setMemoryEnabled,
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
import { sha256File } from '../../modules/vedok-file-utils';
import { inferenceService } from '../services/InferenceService';
import { registerToolRunnerBridge } from '../services/LocalToolRunner';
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
  const [fontScaleOverride, setFontScaleOverrideState] = useState(() => getFontScaleOverride());
  const [highContrastPref, setHighContrastPrefState] = useState(() => getHighContrastPref());
  const [appLockEnabled, setAppLockEnabledState] = useState(() => getAppLockEnabled());
  const [appLocked, setAppLocked] = useState(() => getAppLockEnabled());
  const [appInBackground, setAppInBackground] = useState(false);
  const [activePersonaId, setActivePersonaIdState] = useState(() => getActivePersonaId());
  const [memoryEnabled, setMemoryEnabledState] = useState(() => getMemoryEnabled());
  const [lastBackupAt, setLastBackupAtState] = useState(() => getLastBackupAt());
  const [firstAidAck, setFirstAidAck] = useState(() => hasAcknowledgedFirstAidDisclaimer());
  const [diagnostics, setDiagnostics] = useState(() => inferenceService.getDiagnostics());
  const [modelLoading, setModelLoading] = useState(false);
  const [modelError, setModelError] = useState(null);
  const [modelErrorCode, setModelErrorCode] = useState(null);
  const [generationParams, setGenerationParamsState] = useState(() =>
    inferenceService.getGenerationParams(),
  );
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
    async (record, loadOptions = {}) => {
      if (!record) return null;
      setModelLoading(true);
      setModelError(null);
      setModelErrorCode(null);
      try {
        await inferenceService.loadModel(record, loadOptions);
        refreshDiagnostics();
        return record;
      } catch (err) {
        const code = err?.code || 'MODEL_LOAD_FAILED';
        logger.error('AppContext', { event: 'model_load_failed', id: record.id, code });
        setModelError(err?.message || 'Failed to load offline model.');
        setModelErrorCode(code);
        refreshDiagnostics();
        return null;
      } finally {
        setModelLoading(false);
      }
    },
    [refreshDiagnostics],
  );

  const clearModelError = useCallback(() => {
    setModelError(null);
    setModelErrorCode(null);
  }, []);

  const switchToSmallerModel = useCallback(async () => {
    const candidates = [...installedModels].sort(
      (a, b) => (a.estimated_ram_mb || 0) - (b.estimated_ram_mb || 0),
    );
    const currentRam = activeModel?.estimated_ram_mb ?? Infinity;
    const smaller =
      candidates.find((m) => m.id !== activeModel?.id && (m.estimated_ram_mb || 0) < currentRam) ||
      candidates.find((m) => m.id !== activeModel?.id);
    if (!smaller) {
      throw new Error('No smaller model is installed yet.');
    }
    await setActiveInstalledModel(smaller.id);
    setActiveModelId(smaller.id);
    await refreshLocalState();
    return ensureActiveModelLoaded(smaller);
  }, [installedModels, activeModel, refreshLocalState, ensureActiveModelLoaded]);

  const lowerContextLength = useCallback(
    async (targetContext = 2048) => {
      if (!activeModel) {
        throw new Error('No active model to reload.');
      }
      return ensureActiveModelLoaded(activeModel, { contextLength: targetContext });
    },
    [activeModel, ensureActiveModelLoaded],
  );

  const verifyActiveModelSha256 = useCallback(async () => {
    if (!activeModel?.local_uri || !activeModel?.sha256) {
      throw new Error('No active model available to verify.');
    }
    const actual = String(await sha256File(activeModel.local_uri))
      .trim()
      .toLowerCase();
    const expected = String(activeModel.sha256).trim().toLowerCase();
    return { ok: actual === expected, actual, expected, modelId: activeModel.id };
  }, [activeModel]);

  const updateGenerationParams = useCallback(
    (nextParams) => {
      const saved = inferenceService.setGenerationParams(nextParams);
      setGenerationParamsState(saved);
      refreshDiagnostics();
      return saved;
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

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      const inactive = nextState === 'inactive' || nextState === 'background';
      setAppInBackground(inactive);
      if (inactive && appLockEnabled) {
        setAppLocked(true);
      }
    });
    return () => subscription?.remove?.();
  }, [appLockEnabled]);

  const handleAcknowledgeFirstAid = useCallback(() => {
    acknowledgeFirstAidDisclaimer();
    setFirstAidAck(true);
  }, []);

  const updateFontScaleOverride = useCallback((scale) => {
    setFontScaleOverride(scale);
    setFontScaleOverrideState(getFontScaleOverride());
  }, []);

  const updateHighContrastPref = useCallback((enabled) => {
    setHighContrastPref(enabled);
    setHighContrastPrefState(Boolean(enabled));
  }, []);

  const updateAppLockEnabled = useCallback((enabled) => {
    const next = Boolean(enabled);
    setAppLockEnabled(next);
    setAppLockEnabledState(next);
    if (!next) setAppLocked(false);
  }, []);

  const unlockApp = useCallback(() => {
    setAppLocked(false);
  }, []);

  const lockAppNow = useCallback(() => {
    if (appLockEnabled) setAppLocked(true);
  }, [appLockEnabled]);

  const updateActivePersonaId = useCallback((personaId) => {
    setActivePersonaId(personaId);
    setActivePersonaIdState(personaId || null);
  }, []);

  const updateMemoryEnabled = useCallback((enabled) => {
    setMemoryEnabled(enabled);
    setMemoryEnabledState(Boolean(enabled));
  }, []);

  const refreshLastBackupAt = useCallback(() => {
    setLastBackupAtState(getLastBackupAt());
  }, []);

  const activeProfile = useMemo(() => getProfile(activeProfileId), [activeProfileId]);
  const activeModelRef = useRef(activeModel);

  useEffect(() => {
    activeModelRef.current = activeModel;
  }, [activeModel]);

  useEffect(() => {
    registerToolRunnerBridge({
      activeModel,
      modelLoading,
      activeProfileId,
      getActiveModel: () => activeModelRef.current,
      ensureActiveModelLoaded,
    });
    return () => registerToolRunnerBridge(null);
  }, [activeModel, activeProfileId, ensureActiveModelLoaded, modelLoading]);

  const value = useMemo(
    () => ({
      bootReady,
      deviceRamMb,
      installedModels,
      activeModel,
      modelLoading,
      modelError,
      modelErrorCode,
      clearModelError,
      switchToSmallerModel,
      lowerContextLength,
      verifyActiveModelSha256,
      generationParams,
      updateGenerationParams,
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
      fontScaleOverride,
      updateFontScaleOverride,
      highContrastPref,
      updateHighContrastPref,
      appLockEnabled,
      updateAppLockEnabled,
      appLocked,
      appInBackground,
      unlockApp,
      lockAppNow,
      activePersonaId,
      updateActivePersonaId,
      memoryEnabled,
      updateMemoryEnabled,
      lastBackupAt,
      refreshLastBackupAt,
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
      modelErrorCode,
      clearModelError,
      switchToSmallerModel,
      lowerContextLength,
      verifyActiveModelSha256,
      generationParams,
      updateGenerationParams,
      installedPacks,
      activePackId,
      activeProfileId,
      activeProfile,
      switchProfile,
      telemetryOptIn,
      updateTelemetryOptIn,
      themePreference,
      updateThemePreference,
      fontScaleOverride,
      updateFontScaleOverride,
      highContrastPref,
      updateHighContrastPref,
      appLockEnabled,
      updateAppLockEnabled,
      appLocked,
      appInBackground,
      unlockApp,
      lockAppNow,
      activePersonaId,
      updateActivePersonaId,
      memoryEnabled,
      updateMemoryEnabled,
      lastBackupAt,
      refreshLastBackupAt,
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
