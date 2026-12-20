import React from 'react';
import { Stack } from 'expo-router';

import { VoiceInputScreen } from '../src/screens/VoiceInputScreen';

export default function VoiceInputRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <VoiceInputScreen />
    </>
  );
}
