import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { toast } from 'sonner-native';
import { useTranslation } from 'react-i18next';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { buildInviteLink, type UserSearchResult } from '@trivioq/shared-types';
import { useTheme } from '../context/ThemeContext';
import { radius } from '../theme/radius';
import { env } from '../config/env';
import { useConfirm } from '../components/confirm-modal';
import { Ban, CircleAlert, Copy, Share2, UserPlus, UserX, Users } from '../components/icons';
import { Avatar, Button, ButtonRow, Card, EmptyState, IconButton, SearchField, SegmentedControl, SkeletonList, Tag, Text, screenContent } from '../components/ui';
import { api, queryKeys, useMe } from '../api/queries';
import { fetchFriendships, acceptFriendRequest, declineFriendRequest, removeFriend, sendFriendRequest, blockUser, FriendshipsData, FriendUser } from '../api/friendships';

type Tab = 'friends' | 'requests' | 'find';
type Request = { requestId: string; user: FriendUser; incoming: boolean };

/** Debounces a fast-changing value (search box). */
function useDebounced<T>(value: T, ms: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
}

export default function FriendsScreen() {
  const { t } = useTranslation();
  const { data: me } = useMe();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const confirm = useConfirm();

  const [activeTab, setActiveTab] = useState<Tab>('friends');
  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const debouncedQuery = useDebounced(query.trim(), 350);

  const { data, isLoading, error, refetch } = useQuery<FriendshipsData>({
    queryKey: queryKeys.friendships,
    queryFn: fetchFriendships,
    enabled: !!me,
  });

  const { data: results, isFetching: searching } = useQuery<UserSearchResult[]>({
    queryKey: ['userSearch', debouncedQuery],
    queryFn: () => api.searchUsers(debouncedQuery),
    enabled: activeTab === 'find' && debouncedQuery.length >= 2,
  });

  const { data: referral } = useQuery({ queryKey: queryKeys.referrals, queryFn: api.referrals, enabled: !!me });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.friendships });
    queryClient.invalidateQueries({ queryKey: ['userSearch'] });
    queryClient.invalidateQueries({ queryKey: ['leaderboard', 'friends'] });
  };
  const onError = (err: any) => toast.error(err.response?.data?.error || t('friends.actionFailed'));

  // networkMode 'always': run even when offline so the write is queued by the outbox instead of silently pausing in memory.
  const acceptMutation = useMutation({ mutationFn: acceptFriendRequest, networkMode: 'always', onSuccess: invalidate, onError });
  const declineMutation = useMutation({ mutationFn: declineFriendRequest, networkMode: 'always', onSuccess: invalidate, onError });
  const removeMutation = useMutation({ mutationFn: removeFriend, onSuccess: invalidate, onError });
  const blockMutation = useMutation({ mutationFn: blockUser, onSuccess: invalidate, onError });
  const requestMutation = useMutation({
    mutationFn: sendFriendRequest,
    networkMode: 'always',
    onSuccess: (result) => {
      if (result.queued) return; // the outbox already told the user it will sync later
      toast.success(t('friends.requestSent'));
      invalidate();
    },
    onError,
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const inviteLink = me ? buildInviteLink(env.WEB_URL, me.referralCode ?? me.id) : null;

  const shareInvite = async () => {
    if (!inviteLink) return;
    await Share.share({ message: t('friends.inviteMessage', { link: inviteLink }) });
  };

  const copyInvite = async () => {
    if (!inviteLink) return;
    await Clipboard.setStringAsync(inviteLink);
    toast.success(t('friends.linkCopied'));
  };

  const handleRemove = async (friendshipId: string, name: string) => {
    const ok = await confirm({ title: t('friends.removeTitle', { name }), message: t('friends.removeBody'), confirmLabel: t('friends.remove'), isDestructive: true });
    if (ok) removeMutation.mutate(friendshipId);
  };

  const handleBlock = async (user: FriendUser) => {
    const name = user.displayName || user.username;
    const ok = await confirm({ title: t('friends.blockTitle', { name }), message: t('friends.blockBody'), confirmLabel: t('friends.block'), isDestructive: true });
    if (ok) blockMutation.mutate(user.id);
  };

  const person = (user: FriendUser | UserSearchResult, status: string | null, actions: React.ReactNode) => {
    const name = user.displayName || user.username;
    return (
      <Card style={{ padding: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View accessible accessibilityLabel={`${name}, @${user.username}${status ? `, ${status}` : ''}`} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Avatar name={name} src={user.profilePicture} />
            <View style={{ flex: 1 }}>
              <Text variant="strong" numberOfLines={1}>
                {name}
              </Text>
              <Text variant="small" tone="mute" numberOfLines={1}>
                @{user.username}
              </Text>
            </View>
          </View>
          {status ? <Tag label={status} /> : null}
          {actions}
        </View>
      </Card>
    );
  };

  const renderFriend = ({ item }: { item: FriendshipsData['accepted'][number] }) => {
    const name = item.friend.displayName || item.friend.username;
    return person(
      item.friend,
      null,
      <View style={{ flexDirection: 'row', marginRight: -8 }}>
        <IconButton icon={UserX} label={`${t('friends.remove')} ${name}`} onPress={() => handleRemove(item.friendshipId, name)} />
        <IconButton icon={Ban} tone="bad" label={`${t('friends.block')} ${name}`} onPress={() => handleBlock(item.friend)} />
      </View>,
    );
  };

  const renderRequest = ({ item }: { item: Request }) => {
    if (!item.incoming) return person(item.user, t('friends.pending'), null);
    const name = item.user.displayName || item.user.username;
    return person(
      item.user,
      null,
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Button small kind="line" label={t('friends.decline')} accessibilityLabel={`${t('friends.decline')} ${name}`} onPress={() => declineMutation.mutate(item.requestId)} />
        <Button small label={t('friends.accept')} accessibilityLabel={`${t('friends.accept')} ${name}`} onPress={() => acceptMutation.mutate(item.requestId)} />
      </View>,
    );
  };

  const renderSearchResult = ({ item }: { item: UserSearchResult }) =>
    item.relationship === 'NONE' ? person(item, null, <Button small icon={UserPlus} label={t('friends.add')} accessibilityLabel={`${t('friends.add')} ${item.displayName || item.username}`} disabled={requestMutation.isPending} onPress={() => requestMutation.mutate(item.id)} />) : person(item, t(`friends.relationship.${item.relationship}`), null);

  if (isLoading) return <SkeletonList count={5} itemHeight={74} />;

  const accepted = data?.accepted ?? [];
  const incoming = data?.incomingRequests ?? [];
  const outgoing = data?.outgoingRequests ?? [];
  const requests: Request[] = [...incoming.map((r) => ({ ...r, incoming: true })), ...outgoing.map((r) => ({ ...r, incoming: false }))];

  const inviteCard = (
    <View style={{ backgroundColor: colors.panel, borderRadius: radius.card, padding: 18, gap: 12, overflow: 'hidden', marginTop: 4 }}>
      <View style={{ position: 'absolute', top: -26, right: 14, width: 58, height: 58, borderRadius: 13, backgroundColor: colors.tileC }} />
      <View style={{ position: 'absolute', top: -14, right: 52, width: 58, height: 58, borderRadius: 13, backgroundColor: colors.tileB }} />
      <Text variant="h2" header tone="panelFg" style={{ paddingRight: 110 }}>
        {t('friends.inviteTitle')}
      </Text>
      <Text variant="small" tone="panelFg">
        {t('friends.inviteBody')}
        {referral ? ` ${t('friends.referralRule', { count: referral.streakTarget })}` : ''}
      </Text>
      <ButtonRow>
        <Button kind="inverse" icon={Share2} label={t('friends.shareInvite')} onPress={shareInvite} style={{ paddingHorizontal: 10 }} />
        <Button kind="inverse" icon={Copy} label={t('friends.copyLink')} onPress={copyInvite} style={{ paddingHorizontal: 10 }} />
      </ButtonRow>
      {referral && (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[
            [t('friends.referralInvited'), String(referral.invitedCount)],
            [t('friends.referralPending'), String(referral.pendingCount)],
            [t('friends.referralRewarded'), t('friends.rewardedOf', { count: referral.rewardedCount, max: referral.maxRewards })],
          ].map(([label, value]) => (
            <View key={label} style={{ flex: 1 }} accessible accessibilityLabel={`${label}: ${value}`}>
              <Text variant="h3" tone="panelFg">
                {value}
              </Text>
              <Text variant="caption" tone="panelFg">
                {label}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );

  const refresh = <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} colors={[colors.accent]} />;
  const listProps = { contentContainerStyle: [screenContent, { gap: 10, paddingTop: 14 }], refreshControl: refresh, keyboardShouldPersistTaps: 'handled' as const };

  return (
    <View style={{ flex: 1, backgroundColor: colors.ground, paddingTop: insets.top + 18 }}>
      <View style={{ width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 16, gap: 14 }}>
        <Text variant="h1" header>
          {t('friends.title')}
        </Text>
        <SegmentedControl
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { value: 'friends', label: `${t('friends.title')}${accepted.length ? ` (${accepted.length})` : ''}` },
            { value: 'requests', label: `${t('friends.requests')}${incoming.length ? ` (${incoming.length})` : ''}` },
            { value: 'find', label: t('friends.find') },
          ]}
        />
      </View>

      {activeTab !== 'find' && error ? (
        <EmptyState icon={CircleAlert} tone="bad" title={t('friends.failedToLoad')}>
          <Button kind="line" label={t('common.retry')} onPress={() => refetch()} />
        </EmptyState>
      ) : activeTab === 'friends' ? (
        <FlatList {...listProps} data={accepted} keyExtractor={(item) => item.friendshipId} renderItem={renderFriend} ListEmptyComponent={<EmptyState icon={Users} title={t('friends.noFriendsTitle')} body={t('friends.noFriendsYet')} />} ListFooterComponent={inviteCard} />
      ) : activeTab === 'requests' ? (
        <FlatList {...listProps} data={requests} keyExtractor={(item) => item.requestId} renderItem={renderRequest} ListEmptyComponent={<EmptyState icon={UserPlus} title={t('friends.noRequests')} />} />
      ) : (
        <FlatList
          {...listProps}
          data={debouncedQuery.length >= 2 ? (results ?? []) : []}
          keyExtractor={(item) => item.id}
          renderItem={renderSearchResult}
          ListHeaderComponent={<SearchField label={t('friends.searchPlaceholder')} value={query} onChangeText={setQuery} busy={searching} />}
          ListEmptyComponent={
            searching ? null : (
              <Text tone="mute" center style={{ paddingVertical: 28 }}>
                {debouncedQuery.length < 2 ? t('friends.searchHint') : t('friends.noResults')}
              </Text>
            )
          }
          ListFooterComponent={inviteCard}
        />
      )}
    </View>
  );
}
