import React from 'react';
import { Stack } from 'expo-router';

import { FarmerCompanionScreen } from '../src/screens/FarmerCompanionScreen';

export default function FarmerCompanionRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <FarmerCompanionScreen />
    </>
  );
}
