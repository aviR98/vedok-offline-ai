import React from 'react';
import { Stack } from 'expo-router';

import { FormGeneratorScreen } from '../src/screens/FormGeneratorScreen';

export default function FormGeneratorRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <FormGeneratorScreen />
    </>
  );
}
