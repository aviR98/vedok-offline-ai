import React from 'react';
import { Stack } from 'expo-router';

import { SyllabusTrackerScreen } from '../src/screens/SyllabusTrackerScreen';

export default function SyllabusTrackerRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <SyllabusTrackerScreen />
    </>
  );
}
