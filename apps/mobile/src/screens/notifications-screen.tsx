import React, { useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTheme } from '../context/ThemeContext';
import { radius } from '../theme/radius';
import apiClient from '../api/client';
import { sendOrQueue } from '../lib/outbox';
import { openNotificationTarget } from '../lib/notification-routing';
import { Bell, CircleAlert } from '../components/icons';
import { NotificationRow, type UserNotification } from '../components/notification-row';
import { Button, EmptyState, SegmentedControl, Skeleton, TextLink, screenContent } from '../components/ui';

export default function NotificationsScreen({ navigation }: any) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [refreshing, setRefreshing] = useState(false);

  const {
    data: notifications,
    isLoading,
    isError,
    refetch,
  } = useQuery<UserNotification[]>({
    queryKey: ['notifications'],
    queryFn: async () => {
      const response = await apiClient.get('/v1/notifications/inbox?limit=100');
      return response.data.notifications || [];
    },
    refetchInterval: 30000, // Poll every 30 seconds
  });

  const markAsReadMutation = useMutation({
    networkMode: 'always', // run offline too: the outbox queues it
    mutationFn: async (id: string) => {
      await sendOrQueue({ method: 'post', url: `/v1/notifications/${id}/read` });
    },
    onSuccess: () => {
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
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
    },
  });

  const onRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const all = notifications ?? [];
  const unreadCount = all.filter((n) => !n.isRead).length;
  const shown = filter === 'unread' ? all.filter((n) => !n.isRead) : all;

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.ground }}
      contentContainerStyle={[screenContent, { gap: 0 }]}
      data={shown}
      keyExtractor={(item) => item.id}
      renderItem={({ item, index }) => (
        <View
          style={{
            backgroundColor: colors.surface,
            borderColor: colors.line,
            borderLeftWidth: 1,
            borderRightWidth: 1,
            borderTopWidth: index === 0 ? 1 : 0,
            borderBottomWidth: index === shown.length - 1 ? 1 : 0,
            borderTopLeftRadius: index === 0 ? radius.card : 0,
            borderTopRightRadius: index === 0 ? radius.card : 0,
            borderBottomLeftRadius: index === shown.length - 1 ? radius.card : 0,
            borderBottomRightRadius: index === shown.length - 1 ? radius.card : 0,
            overflow: 'hidden',
          }}
        >
          <NotificationRow
            first={index === 0}
            item={item}
            onPress={() => {
              if (!item.isRead) markAsReadMutation.mutate(item.id);
              openNotificationTarget(navigation, item.data);
            }}
          />
        </View>
      )}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} colors={[colors.accent]} />}
      ListHeaderComponent={
        <View style={{ gap: 6, marginBottom: 14 }}>
          <SegmentedControl
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: `${t('notifications.all')} (${all.length})` },
              { value: 'unread', label: `${t('notifications.unread')} (${unreadCount})` },
            ]}
          />
          {unreadCount > 0 && <TextLink chevron={false} label={markAllAsReadMutation.isPending ? t('notifications.markingAll') : t('notifications.markAllRead')} onPress={() => markAllAsReadMutation.mutate()} style={{ alignSelf: 'flex-end' }} />}
        </View>
      }
      ListEmptyComponent={
        isLoading ? (
          <View style={{ gap: 12 }}>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} height={84} />
            ))}
          </View>
        ) : isError ? (
          <EmptyState icon={CircleAlert} tone="bad" title={t('notifications.loadFailed')}>
            <Button kind="line" label={t('common.retry')} onPress={() => refetch()} />
          </EmptyState>
        ) : (
          <EmptyState icon={Bell} title={filter === 'unread' ? t('notifications.noUnread') : t('notifications.noNotifications')} body={filter === 'unread' ? t('notifications.noUnreadSub') : t('notifications.noNotificationsSub')} />
        )
      }
    />
  );
}
