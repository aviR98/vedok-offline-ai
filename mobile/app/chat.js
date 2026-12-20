import React from 'react';
import { Redirect, useLocalSearchParams } from 'expo-router';

export default function ChatAliasRoute() {
  const params = useLocalSearchParams();
  return <Redirect href={{ pathname: '/(tabs)/chat', params }} />;
}
