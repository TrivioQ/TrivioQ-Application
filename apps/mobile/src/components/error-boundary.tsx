import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Appearance } from 'react-native';
import * as Sentry from '@sentry/react-native';
import i18n from '../i18n';
import { darkColors, lightColors } from '../theme/colors';
import { fonts, type } from '../theme/fonts';
import { radius } from '../theme/radius';
import { CircleAlert } from './icons';

/**
 * Last line of defence: a render error anywhere below would otherwise white-screen the app.
 * It deliberately depends on NO context (theme, auth, query client) — those may be what crashed —
 * so it uses the OS colour scheme, the plain colour values and the i18n instance directly.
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

    const colors = Appearance.getColorScheme() === 'dark' ? darkColors : lightColors;
    return (
      <View style={[styles.container, { backgroundColor: colors.ground }]}>
        <View style={[styles.tile, { backgroundColor: colors.badSoft }]}>
          <CircleAlert size={32} color={colors.bad} />
        </View>
        <Text accessibilityRole="header" style={[type.h2, styles.center, { color: colors.ink }]}>
          {i18n.t('errorBoundary.title')}
        </Text>
        <Text style={[type.body, styles.center, { color: colors.mute }]}>{i18n.t('errorBoundary.body')}</Text>
        <TouchableOpacity accessibilityRole="button" style={[styles.button, { backgroundColor: colors.action }]} activeOpacity={0.8} onPress={() => this.setState({ hasError: false })}>
          <Text style={{ color: colors.actionFg, fontFamily: fonts.semibold, fontSize: 16 }}>{i18n.t('errorBoundary.retry')}</Text>
        </TouchableOpacity>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 8 },
  tile: { width: 64, height: 64, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  center: { textAlign: 'center' },
  button: { marginTop: 18, borderRadius: radius.control, paddingVertical: 14, paddingHorizontal: 28 },
});
