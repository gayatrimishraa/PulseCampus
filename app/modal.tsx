import { StatusBar } from 'expo-status-bar';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/Colors';

export default function ModalScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>PulseCampus Modal</Text>
      <View style={styles.separator} />
      <Text style={styles.subtitle}>
        This is a modal presentation screen.
      </Text>

      <StatusBar style={Platform.OS === 'ios' ? 'light' : 'auto'} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.canvas,
    padding: 24,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: Palette.primary,
  },
  subtitle: {
    fontSize: 14,
    color: Palette.textSecondary,
    textAlign: 'center',
  },
  separator: {
    marginVertical: 20,
    height: 1,
    width: '60%',
    backgroundColor: Palette.cardBorder,
  },
});
