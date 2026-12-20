import * as ImagePicker from 'expo-image-picker';
import * as OcrKit from 'expo-ocr-kit';

import { logger } from '../utils/logger';

function isPermissionGranted(perm) {
  if (!perm) return false;
  if (typeof perm.granted === 'boolean') return perm.granted;
  return perm.status === 'granted';
}

export async function recognizeImageUri(uri, { pageNumber = 1, ocrKit = OcrKit } = {}) {
  if (!uri) {
    throw new Error('No image selected for offline OCR.');
  }
  if (typeof ocrKit?.recognizeText !== 'function') {
    throw new Error('Offline OCR is not available in this build.');
  }

  let result;
  try {
    result = await ocrKit.recognizeText(uri);
  } catch (err) {
    logger.warn('OcrService', { phase: 'recognizeText', message: err?.message });
    throw new Error('Unable to extract text from this image offline. Please try again.');
  }

  const text = String(result?.text || '').trim();
  const blocks = Array.isArray(result?.blocks) ? result.blocks : [];

  if (!text) {
    throw new Error('No printed text found in this image. Try brighter lighting or a closer shot.');
  }

  return {
    uri,
    text,
    blocks,
    pageNumber: Math.max(1, Number(pageNumber) || 1),
  };
}

export async function captureAndRecognizePage({
  pageNumber = 1,
  imagePicker = ImagePicker,
  ocrKit = OcrKit,
} = {}) {
  if (typeof imagePicker?.requestCameraPermissionsAsync === 'function') {
    const perm = await imagePicker.requestCameraPermissionsAsync();
    if (!isPermissionGranted(perm)) {
      throw new Error(
        'Camera permission is needed to scan pages offline. Enable camera access in Settings or choose an image from your library.',
      );
    }
  }

  if (typeof imagePicker?.launchCameraAsync !== 'function') {
    throw new Error('Camera capture is not available on this device.');
  }

  const res = await imagePicker.launchCameraAsync({
    mediaTypes: imagePicker.MediaTypeOptions?.Images ?? ['images'],
    quality: 0.9,
    allowsEditing: false,
  });

  if (res?.canceled || !res?.assets?.length) {
    return null;
  }

  const asset = res.assets[0];
  return recognizeImageUri(asset.uri, { pageNumber, ocrKit });
}

export async function pickImageAndRecognizePage({
  pageNumber = 1,
  imagePicker = ImagePicker,
  ocrKit = OcrKit,
} = {}) {
  if (typeof imagePicker?.requestMediaLibraryPermissionsAsync === 'function') {
    const perm = await imagePicker.requestMediaLibraryPermissionsAsync();
    if (!isPermissionGranted(perm)) {
      throw new Error(
        'Photo library permission is needed to import a scanned page offline. Enable photo access in Settings.',
      );
    }
  }

  if (typeof imagePicker?.launchImageLibraryAsync !== 'function') {
    throw new Error('Photo library picker is not available on this device.');
  }

  const res = await imagePicker.launchImageLibraryAsync({
    mediaTypes: imagePicker.MediaTypeOptions?.Images ?? ['images'],
    quality: 0.9,
    allowsEditing: false,
  });

  if (res?.canceled || !res?.assets?.length) {
    return null;
  }

  const asset = res.assets[0];
  return recognizeImageUri(asset.uri, { pageNumber, ocrKit });
}
