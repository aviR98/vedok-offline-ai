import { expect, test, type Page } from '@playwright/test';

const API_BASE_URL = 'http://127.0.0.1:8000';

function trackRuntimeErrors(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  return { consoleErrors, pageErrors };
}

test('home page RAM checker queries live manifest and renders ok/warn/block states', async ({
  page,
}) => {
  const { consoleErrors, pageErrors } = trackRuntimeErrors(page);

  const manifestResponsePromise = page.waitForResponse(
    (res) => res.url().startsWith(`${API_BASE_URL}/v1/models/manifest`) && res.status() === 200,
  );

  await page.goto('/');

  const manifestResponse = await manifestResponsePromise;
  const manifestBody = await manifestResponse.json();
  expect(manifestBody.schema_version).toBe('1');
  expect(manifestBody.algorithm).toBe('Ed25519');
  expect(Array.isArray(manifestBody.payload.models)).toBe(true);
  expect(manifestBody.payload.models.length).toBeGreaterThan(0);

  await expect(page.getByRole('heading', { name: 'Can My Phone Run Vedok?' })).toBeVisible();
  await expect(
    page.getByText(`Live manifest v${manifestBody.payload.manifest_version}`),
  ).toBeVisible();

  // Default 6 GB (6144 MB): 3 compatible (ok), 2 tight fit (warn), 0 blocked
  await expect(page.getByTestId('selected-ram')).toContainText('6 GB (6144 MB)');
  await expect(page.getByTestId('model-card-llama-3.2-1b-instruct-q4_k_m')).toHaveAttribute(
    'data-status',
    'ok',
  );
  await expect(page.getByTestId('model-card-qwen2.5-3b-instruct-q4_k_m')).toHaveAttribute(
    'data-status',
    'warn',
  );
  await expect(page.getByTestId('ram-summary')).toContainText('3 compatible');
  await expect(page.getByTestId('ram-summary')).toContainText('2 tight fit');

  // Switch to 3 GB (3072 MB): smaller models stay ok, larger models become blocked
  const threeGbResponsePromise = page.waitForResponse(
    (res) =>
      res.url().startsWith(`${API_BASE_URL}/v1/models/manifest`) &&
      res.url().includes('ram_mb=3072') &&
      res.status() === 200,
  );
  await page.getByRole('button', { name: '3 GB', exact: true }).click();
  await threeGbResponsePromise;

  await expect(page.getByTestId('selected-ram')).toContainText('3 GB (3072 MB)');
  await expect(page.getByTestId('model-card-llama-3.2-1b-instruct-q4_k_m')).toHaveAttribute(
    'data-status',
    'ok',
  );
  await expect(page.getByTestId('model-card-qwen2.5-1.5b-instruct-q4_k_m')).toHaveAttribute(
    'data-status',
    'block',
  );
  await expect(page.getByTestId('ram-summary')).toContainText('3 blocked');

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('benchmarks page renders live telemetry summary empty state and catalog sources without errors', async ({
  page,
}) => {
  const { consoleErrors, pageErrors } = trackRuntimeErrors(page);

  const manifestResponsePromise = page.waitForResponse(
    (res) => res.url().startsWith(`${API_BASE_URL}/v1/models/manifest`) && res.status() === 200,
  );
  const summaryResponsePromise = page.waitForResponse(
    (res) => res.url().startsWith(`${API_BASE_URL}/v1/telemetry/summary`) && res.status() === 200,
  );

  await page.goto('/benchmarks');

  const manifestResponse = await manifestResponsePromise;
  const manifestBody = await manifestResponse.json();
  const summaryResponse = await summaryResponsePromise;
  const summaryBody = await summaryResponse.json();
  expect(summaryBody.schema_version).toBe('1');
  expect(summaryBody.min_bucket_samples).toBeGreaterThanOrEqual(5);

  await expect(page.getByRole('heading', { name: 'Verified Model Specs' })).toBeVisible();
  await expect(page.getByText('Live signed catalog')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Read-Only Model Source Registry' }),
  ).toBeVisible();
  await expect(page.getByTestId('catalog-sources-status')).toContainText('Live manifest sources');

  const firstModel = manifestBody.payload.models[0];
  const firstSourceCard = page.getByTestId(`catalog-source-${firstModel.id}`);
  await expect(firstSourceCard).toContainText(firstModel.download_url);
  await expect(firstSourceCard).toContainText(firstModel.sha256);
  await expect(firstSourceCard).toContainText(manifestBody.key_id);

  await expect(page.getByTestId('telemetry-empty-state')).toBeVisible();
  await expect(page.getByTestId('telemetry-empty-state')).toContainText(
    `Current sample count: ${summaryBody.total_samples}.`,
  );

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('privacy page returns 200 and renders Google Play and Apple Privacy sections', async ({
  page,
}) => {
  const { consoleErrors, pageErrors } = trackRuntimeErrors(page);

  const response = await page.goto('/privacy');
  expect(response).not.toBeNull();
  expect(response!.status()).toBe(200);

  await expect(page.getByText('Google Play Data Safety & Apple App Store Privacy')).toBeVisible();
  await expect(page.getByRole('heading', { name: '1. Data Safety Summary' })).toBeVisible();
  await expect(page.getByText(/Google Play Data Safety declarations/i)).toBeVisible();
  await expect(page.getByText(/Apple App Store Privacy Nutrition Labels/i)).toBeVisible();

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
