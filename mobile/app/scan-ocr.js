import React from 'react';
import { Stack } from 'expo-router';

import { ScanOcrScreen } from '../src/screens/ScanOcrScreen';

export default function ScanOcrRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ScanOcrScreen />
    </>
  );
}
