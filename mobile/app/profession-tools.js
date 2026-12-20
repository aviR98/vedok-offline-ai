import React from 'react';
import { Stack } from 'expo-router';

import { ProfessionToolsScreen } from '../src/screens/ProfessionToolsScreen';

export default function ProfessionToolsRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ProfessionToolsScreen />
    </>
  );
}
