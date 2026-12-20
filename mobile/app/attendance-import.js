import React from 'react';
import { Stack } from 'expo-router';

import { AttendanceImportScreen } from '../src/screens/AttendanceImportScreen';

export default function AttendanceImportRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <AttendanceImportScreen />
    </>
  );
}
