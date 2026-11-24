import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Appearance } from 'react-native';
import * as Sentry from '@sentry/react-native';
import i18n from '../i18n';

/**
 * Last line of defence: a render error anywhere below would otherwise white-screen the app.
 * It deliberately depends on NO context (theme, auth, query client) — those may be what crashed —
 * so it uses the OS colour scheme and the i18n instance directly.
 */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    Sentry.captureException(error, { contexts: { react: { componentStack: info.componentStack ?? '' } } });
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    const dark = Appearance.getColorScheme() === 'dark';
    const text = dark ? '#F8FAFC' : '#0F172A';
    return (
      <View style={[styles.container, { backgroundColor: dark ? '#0B1220' : '#FFFFFF' }]}>
        <Text style={styles.emoji}>😵</Text>
        <Text accessibilityRole="header" style={[styles.title, { color: text }]}>
          {i18n.t('errorBoundary.title')}
        </Text>
        <Text style={[styles.body, { color: text }]}>{i18n.t('errorBoundary.body')}</Text>
        <TouchableOpacity accessibilityRole="button" style={styles.button} activeOpacity={0.8} onPress={() => this.setState({ hasError: false })}>
          <Text style={styles.buttonText}>{i18n.t('errorBoundary.retry')}</Text>
        </TouchableOpacity>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emoji: { fontSize: 56, marginBottom: 16 },
  title: { fontSize: 22, fontWeight: '800', textAlign: 'center' },
  body: { fontSize: 15, textAlign: 'center', marginTop: 12, lineHeight: 22, opacity: 0.75 },
  button: { marginTop: 28, backgroundColor: '#EA6B4A', borderRadius: 12, paddingVertical: 14, paddingHorizontal: 28 },
  buttonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
});
