import React, { useState } from 'react';
import { FlatList, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../theme/fonts';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import apiClient from '../api/client';
import { sendOrQueue } from '../lib/outbox';
import { openNotificationTarget } from '../lib/notification-routing';
import { Bell, X } from './icons';
import { NotificationRow, type UserNotification } from './notification-row';
import { Card, EmptyState, IconButton, Text, TextLink } from './ui';

interface NotificationBellProps {
  navigation?: any;
}

export function NotificationBell({ navigation }: NotificationBellProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [isVisible, setIsVisible] = useState(false);
  const { t } = useTranslation();

  const { data: notifications } = useQuery<UserNotification[]>({
    queryKey: ['notifications-preview'],
    queryFn: async () => {
      const response = await apiClient.get('/v1/notifications/inbox?limit=5');
      return response.data.notifications || [];
    },
    refetchInterval: 30000,
  });

  const markAsReadMutation = useMutation({
    networkMode: 'always', // run offline too: the outbox queues it
    mutationFn: async (id: string) => {
      await sendOrQueue({ method: 'post', url: `/v1/notifications/${id}/read` });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications-preview'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
    },
  });

  const markAllAsReadMutation = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      await sendOrQueue({ method: 'post', url: '/v1/notifications/read-all' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications-preview'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
      setIsVisible(false);
    },
  });

  const unreadCount = (notifications || []).filter((n) => !n.isRead).length;

  const handleNotificationPress = (item: UserNotification) => {
    if (!item.isRead) markAsReadMutation.mutate(item.id);
    setIsVisible(false);
    if (!openNotificationTarget(navigation, item.data)) navigation?.navigate('Notifications');
  };

  const handleViewAll = () => {
    setIsVisible(false);
    navigation?.navigate('Notifications');
  };

  const count = notifications?.length ?? 0;

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={unreadCount > 0 ? t('notifications.bellUnread', { count: unreadCount }) : t('notifications.title')} onPress={() => setIsVisible(true)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
        <Bell size={23} color={colors.ink} />
        {unreadCount > 0 && (
          <View style={{ position: 'absolute', top: 3, right: 2, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 6, backgroundColor: colors.bad, alignItems: 'center', justifyContent: 'center' }}>
            <Text allowFontScaling={false} style={{ fontFamily: fonts.bold, fontSize: 11, lineHeight: 14, color: colors.surface }}>
              {unreadCount > 9 ? '9+' : unreadCount}
            </Text>
          </View>
        )}
      </Pressable>

      <Modal visible={isVisible} transparent animationType="fade" onRequestClose={() => setIsVisible(false)}>
        <Pressable accessibilityLabel={t('common.close')} onPress={() => setIsVisible(false)} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.scrim }} />
        <View pointerEvents="box-none" style={{ flex: 1, alignItems: 'center', paddingTop: insets.top + 52, paddingBottom: insets.bottom + 24, paddingHorizontal: 16 }}>
          <Card accessibilityViewIsModal style={{ width: '100%', maxWidth: 480, padding: 0, gap: 0, overflow: 'hidden', flexShrink: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: colors.line }}>
              <Text variant="h3" header>
                {t('notifications.title')}
              </Text>
              {unreadCount > 0 ? <TextLink chevron={false} label={t('notifications.markAllRead')} onPress={() => markAllAsReadMutation.mutate()} /> : <IconButton icon={X} label={t('common.close')} onPress={() => setIsVisible(false)} style={{ marginRight: -10 }} />}
            </View>
            {count === 0 ? <EmptyState icon={Bell} title={t('notifications.noNotifications')} body={t('notifications.noNotificationsSub')} /> : <FlatList data={notifications} keyExtractor={(item) => item.id} style={{ flexGrow: 0 }} renderItem={({ item, index }) => <NotificationRow first={index === 0} item={item} onPress={() => handleNotificationPress(item)} />} />}
            <View style={{ borderTopWidth: 1, borderTopColor: colors.line, alignItems: 'center' }}>
              <TextLink label={t('notifications.viewAll')} onPress={handleViewAll} />
            </View>
          </Card>
        </View>
      </Modal>
    </>
  );
}
