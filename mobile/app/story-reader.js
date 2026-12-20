import React from 'react';
import { Stack } from 'expo-router';

import { StoryReaderScreen } from '../src/screens/StoryReaderScreen';

export default function StoryReaderRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <StoryReaderScreen />
    </>
  );
}
