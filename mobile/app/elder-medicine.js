import React from 'react';
import { Stack } from 'expo-router';

import { ElderMedicineScreen } from '../src/screens/ElderMedicineScreen';

export default function ElderMedicineRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ElderMedicineScreen />
    </>
  );
}
