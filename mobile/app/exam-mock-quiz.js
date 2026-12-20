import React from 'react';
import { Stack } from 'expo-router';

import { ExamMockQuizScreen } from '../src/screens/ExamMockQuizScreen';

export default function ExamMockQuizRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ExamMockQuizScreen />
    </>
  );
}
