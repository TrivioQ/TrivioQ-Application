import React, { useEffect, useMemo, useRef } from 'react';
import { AccessibilityInfo, Animated, Dimensions, Easing, Modal, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../context/ThemeContext';
import { radius } from '../theme/radius';
import { Flame } from './icons';
import { Button, IconTile, Text } from './ui';

const PIECES = 18;

/** Full-screen celebration shown when a streak milestone is reached. The falling tiles are the ones from the logo. */
export function MilestoneModal({ streak, visible, onClose }: { streak: number | null; visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const scale = useRef(new Animated.Value(0.6)).current;
  const fall = useRef(new Animated.Value(0)).current;
  const { width, height } = Dimensions.get('window');
  const [reduceMotion, setReduceMotion] = React.useState(false);

  // Random positions are fixed per mount so pieces don't jump on re-render.
  const pieces = useMemo(() => Array.from({ length: PIECES }).map(() => ({ x: Math.random() * width, delay: Math.random() * 0.4, size: 12 + Math.random() * 16 })), [width]);
  const pieceColors = [colors.tileB, colors.tileC, colors.accentSoft];

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then(setReduceMotion)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!visible) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    AccessibilityInfo.announceForAccessibility(t('milestone.title', { count: streak ?? 0 }));
    if (reduceMotion) {
      scale.setValue(1);
      return;
    }
    scale.setValue(0.6);
    fall.setValue(0);
    Animated.parallel([Animated.spring(scale, { toValue: 1, friction: 5, useNativeDriver: true }), Animated.timing(fall, { toValue: 1, duration: 2200, easing: Easing.in(Easing.quad), useNativeDriver: true })]).start();
  }, [visible, streak, scale, fall, t, reduceMotion]);

  if (!streak) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        {!reduceMotion &&
          pieces.map((p, i) => (
            <Animated.View
              key={i}
              importantForAccessibility="no"
              style={{
                position: 'absolute',
                top: -40,
                left: p.x,
                width: p.size,
                height: p.size,
                borderRadius: p.size * 0.22,
                backgroundColor: pieceColors[i % pieceColors.length],
                transform: [{ translateY: fall.interpolate({ inputRange: [0, 1], outputRange: [0, height + 80] }) }, { rotate: fall.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${(i % 2 ? 1 : -1) * 360}deg`] }) }],
                opacity: fall.interpolate({ inputRange: [0, p.delay, 1], outputRange: [0, 1, 0.6] }),
              }}
            />
          ))}
        <Animated.View accessibilityViewIsModal style={{ transform: [{ scale }], backgroundColor: colors.surface, borderRadius: radius.card, padding: 26, alignItems: 'center', gap: 10, width: '100%', maxWidth: 360 }}>
          <IconTile icon={Flame} tone="tileB" size={76} />
          <Text variant="h1" header center style={{ marginTop: 8 }}>
            {t('milestone.title', { count: streak })}
          </Text>
          <Text tone="mute" center>
            {t('milestone.body')}
          </Text>
          <Button label={t('milestone.cta')} onPress={onClose} style={{ alignSelf: 'stretch', marginTop: 12 }} />
        </Animated.View>
      </View>
    </Modal>
  );
}
