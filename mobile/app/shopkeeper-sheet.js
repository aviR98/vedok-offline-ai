import React from 'react';
import { Stack } from 'expo-router';

import { ShopkeeperSheetScreen } from '../src/screens/ShopkeeperSheetScreen';

export default function ShopkeeperSheetRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ShopkeeperSheetScreen />
    </>
  );
}
