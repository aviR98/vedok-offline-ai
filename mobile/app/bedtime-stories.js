import React from 'react';
import { Stack } from 'expo-router';

import { BedtimeStoriesScreen } from '../src/screens/BedtimeStoriesScreen';

export default function BedtimeStoriesRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <BedtimeStoriesScreen />
    </>
  );
}
