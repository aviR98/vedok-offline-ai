import React from 'react';
import { Stack } from 'expo-router';

import { AttendanceTrackerScreen } from '../src/screens/AttendanceTrackerScreen';

export default function AttendanceTrackerRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <AttendanceTrackerScreen />
    </>
  );
}
