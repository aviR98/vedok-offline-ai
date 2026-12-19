import React, { useMemo } from 'react';
import { ScrollView, Text } from 'react-native';

import { ScreenContainer } from '../src/components/ScreenContainer';
import { DownloadManagerContent } from '../src/components/DownloadManagerSheet';
import { createDownloadManagerStyles } from '../src/components/DownloadManagerSheet.styles';
import { useTheme } from '../src/theme/ThemeProvider';

export default function DownloadsRoute() {
  const theme = useTheme();
  const styles = useMemo(() => createDownloadManagerStyles(theme), [theme]);

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.screenScroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.screenHeading}>Downloads & Queue</Text>
        <Text style={styles.screenSubtitle}>
          Active, paused, and interrupted downloads persist safely on your device.
        </Text>
        <DownloadManagerContent />
      </ScrollView>
    </ScreenContainer>
  );
}
