import React from 'react';
import { Stack } from 'expo-router';

import { FlashcardsScreen } from '../src/screens/FlashcardsScreen';

export default function FlashcardsRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <FlashcardsScreen />
    </>
  );
}
