import React, { useRef, useState } from 'react';
import { Share, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../theme/fonts';
import { Share2 } from './icons';
import { Button, Text } from './ui';

export interface ShareCardData {
  streak: number;
  totalScore: number;
  pointsAwarded: number;
  category: string;
  isCorrect: boolean;
}

/**
 * Renders a branded result card off-screen, captures it as a PNG and opens the
 * native share sheet. Falls back to a text share if image sharing is unavailable.
 */
export function ShareCardButton({ data }: { data: ShareCardData }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const cardRef = useRef<View>(null);
  const [busy, setBusy] = useState(false);
  const textMessage = data.streak > 0 ? t('drop.shareMessage', { streak: data.streak }) : t('drop.shareMessageScore', { score: data.totalScore.toLocaleString() });

  const handleShare = async () => {
    setBusy(true);
    try {
      if (await Sharing.isAvailableAsync()) {
        const uri = await captureRef(cardRef, { format: 'png', quality: 1, result: 'tmpfile' });
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: textMessage, UTI: 'public.png' });
      } else {
        await Share.share({ message: textMessage });
      }
    } catch (error: any) {
      console.error('Share failed:', error);
      toast.error(t('drop.shareFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {/* Off-screen card; collapsable={false} keeps the native view so it can be captured. */}
      <View style={{ position: 'absolute', left: -10000, top: 0 }} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <View ref={cardRef} collapsable={false} style={{ width: 360, padding: 28, backgroundColor: colors.panel, overflow: 'hidden' }}>
          <View style={{ position: 'absolute', top: -34, right: 34, width: 104, height: 104, borderRadius: 18, backgroundColor: colors.tileC }} />
          <View style={{ position: 'absolute', top: 6, right: 98, width: 104, height: 104, borderRadius: 18, backgroundColor: colors.tileB }} />
          <Text variant="h2" tone="panelFg">
            TrivioQ
          </Text>
          <View style={{ height: 78 }} />
          <Text variant="small" tone="panelFg">
            {data.category}
          </Text>
          <Text tone="panelFg" style={{ fontFamily: fonts.displayBold, fontSize: 38, lineHeight: 44, marginTop: 4 }}>
            {data.streak > 0 ? t('share.streakLine', { count: data.streak }) : t('share.scoreLine', { score: data.totalScore.toLocaleString() })}
          </Text>
          {data.streak > 0 && (
            <Text tone="panelFg" style={{ marginTop: 8 }}>
              {t('share.scoreLine', { score: data.totalScore.toLocaleString() })}
            </Text>
          )}
          {data.pointsAwarded > 0 && (
            <Text variant="strong" style={{ color: colors.tileC, marginTop: 2 }}>
              {t('share.pointsLine', { count: data.pointsAwarded })}
            </Text>
          )}
          <Text variant="small" tone="panelFg" style={{ marginTop: 24 }}>
            {t('share.cta')}
          </Text>
        </View>
      </View>

      <Button kind="line" icon={Share2} label={t('drop.shareButton')} onPress={handleShare} busy={busy} />
    </>
  );
}
