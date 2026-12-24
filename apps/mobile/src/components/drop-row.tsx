import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { DropHistoryItem } from '@trivioq/shared-types';
import { dropStatus, type DropStatus } from '../lib/format';
import { Check, Clock3, Eye, X, type LucideIcon } from './icons';
import { MarkdownText } from './markdown-text';
import { IconTile, Text, type Tone } from './ui';

export const DROP_STATUS: Record<DropStatus, { icon: LucideIcon; tone: Tone; label: string }> = {
  correct: { icon: Check, tone: 'accent', label: 'history.correct' },
  incorrect: { icon: X, tone: 'bad', label: 'history.incorrect' },
  revealed: { icon: Eye, tone: 'plain', label: 'history.revealed' },
  unanswered: { icon: Clock3, tone: 'plain', label: 'history.unanswered' },
};

/** One answered question: result tile, question, then category, time and points. */
export function DropRow({ drop, time, children }: { drop: DropHistoryItem; time: string; children?: React.ReactNode }) {
  const { t } = useTranslation();
  const { icon, tone, label } = DROP_STATUS[dropStatus(drop)];
  const level = drop.question.difficultyLevel.toLowerCase();
  const meta = [drop.question.categories[0]?.name, t(`common.${level}`), time].filter(Boolean).join(', ');

  return (
    <View style={{ flexDirection: 'row', gap: 13, alignItems: 'flex-start' }}>
      <IconTile icon={icon} tone={tone} label={t(label)} />
      <View style={{ flex: 1, gap: 3 }}>
        <MarkdownText option>{drop.question.questionText}</MarkdownText>
        <Text variant="caption" tone="mute">
          {meta}
        </Text>
        {children}
      </View>
      <Text variant="smallStrong" tone={drop.pointsAwarded > 0 ? 'accent' : 'mute'} accessibilityLabel={t('drop.points', { count: drop.pointsAwarded })}>
        {drop.pointsAwarded > 0 ? `+${drop.pointsAwarded}` : drop.pointsAwarded}
      </Text>
    </View>
  );
}
