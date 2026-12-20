import type {
  ManifestPayload,
  PackEntry,
  SignedManifestResponse,
  SignedPacksResponse,
  TelemetrySummaryResponse,
} from './types';

// Static snapshot mirroring backend/app/data/manifest.payload.json (used only when API is offline).
export const FALLBACK_MANIFEST_PAYLOAD: ManifestPayload = {
  manifest_version: '2026.12.1',
  issued_at: '2026-12-19T00:00:00Z',
  expires_at: '2027-12-31T00:00:00Z',
  models: [
    {
      id: 'llama-3.2-1b-instruct-q4_k_m',
      name: 'Llama 3.2 1B Instruct',
      family: 'llama-3.2',
      quant: 'Q4_K_M',
      kv_cache_quant: 'q8_0',
      context_length: 4096,
      size_bytes: 807694464,
      estimated_ram_mb: 1400,
      sha256: '6f85a640a97cf2bf5b8e764087b1e83da0fdb51d7c9fab7d0fece9385611df83',
      download_url:
        'https://huggingface.co/bartowski/Llama-3.2-1B-Instruct-GGUF/resolve/067b946cf014b7c697f3654f621d577a3e3afd1c/Llama-3.2-1B-Instruct-Q4_K_M.gguf',
      platforms: ['ios', 'android'],
      license: 'Llama-3.2-Community',
      min_app_version: '1.0.0',
    },
    {
      id: 'gemma-3-1b-it-q4_k_m',
      name: 'Gemma 3 1B IT',
      family: 'gemma-3',
      quant: 'Q4_K_M',
      kv_cache_quant: 'q8_0',
      context_length: 4096,
      size_bytes: 806058240,
      estimated_ram_mb: 1450,
      sha256: '8ccc5cd1f1b3602548715ae25a66ed73fd5dc68a210412eea643eb20eb75a135',
      download_url:
        'https://huggingface.co/ggml-org/gemma-3-1b-it-GGUF/resolve/f9c28bcd85737ffc5aef028638d3341d49869c27/gemma-3-1b-it-Q4_K_M.gguf',
      platforms: ['ios', 'android'],
      license: 'Gemma-Terms',
      min_app_version: '1.0.0',
    },
    {
      id: 'qwen2.5-1.5b-instruct-q4_k_m',
      name: 'Qwen 2.5 1.5B Instruct',
      family: 'qwen-2.5',
      quant: 'Q4_K_M',
      kv_cache_quant: 'q8_0',
      context_length: 4096,
      size_bytes: 1117320736,
      estimated_ram_mb: 1900,
      sha256: '6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e',
      download_url:
        'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/91cad51170dc346986eccefdc2dd33a9da36ead9/qwen2.5-1.5b-instruct-q4_k_m.gguf',
      platforms: ['ios', 'android'],
      license: 'Apache-2.0',
      min_app_version: '1.0.0',
    },
    {
      id: 'qwen2.5-3b-instruct-q4_k_m',
      name: 'Qwen 2.5 3B Instruct',
      family: 'qwen-2.5',
      quant: 'Q4_K_M',
      kv_cache_quant: 'q8_0',
      context_length: 4096,
      size_bytes: 2104932768,
      estimated_ram_mb: 3200,
      sha256: '626b4a6678b86442240e33df819e00132d3ba7dddfe1cdc4fbb18e0a9615c62d',
      download_url:
        'https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/7dabda4d13d513e3e842b20f0d435c732f172cbe/qwen2.5-3b-instruct-q4_k_m.gguf',
      platforms: ['ios', 'android'],
      license: 'Qwen-Research',
      min_app_version: '1.0.0',
    },
    {
      id: 'phi-3.5-mini-instruct-q4_k_m',
      name: 'Phi-3.5 Mini Instruct',
      family: 'phi-3.5',
      quant: 'Q4_K_M',
      kv_cache_quant: 'q8_0',
      context_length: 4096,
      size_bytes: 2393232672,
      estimated_ram_mb: 3600,
      sha256: 'e4165e3a71af97f1b4820da61079826d8752a2088e313af0c7d346796c38eff5',
      download_url:
        'https://huggingface.co/bartowski/Phi-3.5-mini-instruct-GGUF/resolve/6d70da17e749a471ccb62ade694486011a75cda3/Phi-3.5-mini-instruct-Q4_K_M.gguf',
      platforms: ['ios', 'android'],
      license: 'MIT',
      min_app_version: '1.0.0',
    },
  ],
};

export const FALLBACK_MANIFEST: SignedManifestResponse = {
  schema_version: '1',
  key_id: 'vedok-ed25519-prod-2026-01',
  algorithm: 'Ed25519',
  canonicalization: 'RFC8785',
  signature: '',
  payload: FALLBACK_MANIFEST_PAYLOAD,
  filter: null,
};

// Mirrors backend/app/data/packs.payload.json
export const LIFE_PACKS: PackEntry[] = [
  {
    id: 'first-aid-emergency',
    title: 'First Aid & Emergency',
    summary:
      'Offline read-only reference for CPR, bleeding control, burns, choking, triage basics, and disaster readiness.',
    category: 'emergency',
    recommended_model_id: 'qwen2.5-1.5b-instruct-q4_k_m',
    size_bytes: 36864,
    sha256: '85419bb965b34905ee0090a2f87ddae184953f0c6b7bdcccd6dcb8ddb2e420d0',
    download_url:
      'https://github.com/aviR98/vedok-offline-ai/releases/download/packs-v2026.12.1/first-aid-emergency.sqlite',
    platforms: ['ios', 'android'],
    license: 'CC-BY-SA-4.0',
  },
  {
    id: 'student-formulas',
    title: 'Student Formulas',
    summary:
      'Offline read-only formula sheets and worked quick references for algebra, calculus, physics, chemistry, and statistics.',
    category: 'education',
    recommended_model_id: 'qwen2.5-1.5b-instruct-q4_k_m',
    size_bytes: 36864,
    sha256: 'a4d43fefd51f271868907693bf80844559e0c4fdc213df069e59e2049287cbb3',
    download_url:
      'https://github.com/aviR98/vedok-offline-ai/releases/download/packs-v2026.12.1/student-formulas.sqlite',
    platforms: ['ios', 'android'],
    license: 'CC-BY-4.0',
  },
  {
    id: 'offline-basics',
    title: 'Offline Basics',
    summary:
      'Everyday practical checklists covering water purification, home repair, travel phrasebooks, and offline troubleshooting.',
    category: 'productivity',
    recommended_model_id: 'llama-3.2-1b-instruct-q4_k_m',
    size_bytes: 36864,
    sha256: '3ff3b13fe3cd9c64d8bfb34a7d4d33a77cb336a85f728a18b86bf6186541786a',
    download_url:
      'https://github.com/aviR98/vedok-offline-ai/releases/download/packs-v2026.12.1/offline-basics.sqlite',
    platforms: ['ios', 'android'],
    license: 'MIT',
  },
];

export const FALLBACK_PACKS: SignedPacksResponse = {
  schema_version: '1',
  key_id: 'vedok-ed25519-prod-2026-01',
  algorithm: 'Ed25519',
  canonicalization: 'RFC8785',
  signature: '',
  payload: {
    packs_version: '2026.12.1',
    issued_at: '2026-12-19T00:00:00Z',
    expires_at: '2027-12-31T00:00:00Z',
    packs: LIFE_PACKS,
  },
  filter: null,
};

export const EMPTY_TELEMETRY_SUMMARY: TelemetrySummaryResponse = {
  schema_version: '1',
  generated_at: '',
  min_bucket_samples: 5,
  persistence: 'ephemeral-memory',
  total_samples: 0,
  buckets: [],
};
