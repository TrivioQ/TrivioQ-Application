import React from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../context/ThemeContext';
import { notificationIcon } from '../lib/notification-routing';
import { IconTile, Text } from './ui';

export interface UserNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  data?: Record<string, any> | null;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}

/** Row used by the bell's preview list and the Notifications screen. Unread rows are tinted, carry a dot and say so to screen readers. */
export function NotificationRow({ item, onPress, first }: { item: UserNotification; onPress: () => void; first?: boolean }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const when = new Date(item.createdAt).toLocaleDateString(i18n.language, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${!item.isRead ? `${t('notifications.unread')}: ` : ''}${item.title}. ${item.body}. ${when}`}
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', gap: 13, paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: first ? 0 : 1, borderTopColor: colors.line, backgroundColor: item.isRead ? 'transparent' : colors.accentSoft, opacity: pressed ? 0.7 : 1 })}
    >
      <IconTile icon={notificationIcon(item.type)} tone={item.isRead ? 'plain' : 'action'} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text variant="smallStrong" style={{ flex: 1 }}>
            {item.title}
          </Text>
          {!item.isRead && <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: colors.tileB }} />}
        </View>
        <Text variant="small" tone="mute">
          {item.body}
        </Text>
        <Text variant="caption" tone="mute">
          {when}
        </Text>
      </View>
    </Pressable>
  );
}
