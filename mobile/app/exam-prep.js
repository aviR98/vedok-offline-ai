import React from 'react';
import { Stack } from 'expo-router';

import { ExamPrepScreen } from '../src/screens/ExamPrepScreen';

export default function ExamPrepRoute() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ExamPrepScreen />
    </>
  );
}
