import React from 'react';
import { Stack } from 'expo-router';

import { ExamResultsScreen } from '../src/screens/ExamResultsScreen';

export default function ExamResultsRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ExamResultsScreen />
    </>
  );
}
