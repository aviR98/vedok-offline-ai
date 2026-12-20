import React from 'react';
import { Stack } from 'expo-router';

import { FormPreviewScreen } from '../src/screens/FormPreviewScreen';

export default function FormPreviewRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <FormPreviewScreen />
    </>
  );
}
