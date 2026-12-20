import React from 'react';
import { Stack } from 'expo-router';

import { LanguagesScreen } from '../src/screens/LanguagesScreen';

export default function LanguagesRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <LanguagesScreen />
    </>
  );
}
