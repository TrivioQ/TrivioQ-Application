'use client';

import React, { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Ban, Copy, LoaderCircle, Search, Share2, UserMinus, UserPlus } from 'lucide-react';
import { buildInviteLink } from '@trivioq/shared-types';
import { api } from '@/lib/queries';
import { useUserProfile } from '@/hooks/use-user-profile';
import { useConfirm } from '@/components/confirm-modal';
import { useFriendships, type FriendUser } from '@/hooks/use-friendships';
import { FriendCard } from '@/components/friends/FriendCard';
import { Button, Card, Field, H2, IconButton, Page, PageHeader, Skeleton, StackCard, inputClass } from '@/components/ui';

const nameOf = (u: FriendUser) => u.displayName || u.username;

function InviteCard() {
  const t = useTranslations('friends');
  const { data: me } = useUserProfile();
  const { data: referral } = useQuery({ queryKey: ['referrals'], queryFn: api.referrals, enabled: !!me });
  const inviteLink = me && typeof window !== 'undefined' ? buildInviteLink(window.location.origin, me.referralCode ?? me.id) : null;

  const copyInvite = async () => {
    if (!inviteLink) return;
    await navigator.clipboard.writeText(inviteLink);
    toast.success(t('linkCopied'));
  };

  const shareInvite = async () => {
    if (!inviteLink) return;
    if (navigator.share) {
      await navigator.share({ text: t('inviteMessage', { link: inviteLink }) }).catch(() => undefined);
    } else {
      await copyInvite();
    }
  };

  return (
    <StackCard className="flex flex-col gap-4 sm:!p-6">
      <H2 className="text-2xl">{t('inviteTitle')}</H2>
      <p className="text-mute">{t('inviteBody')}</p>
      {inviteLink && (
        <>
          <Field id="invite-link" label={t('inviteLinkLabel')} readOnly value={inviteLink} onFocus={(e) => e.currentTarget.select()} />
          <div className="flex flex-wrap gap-2.5">
            <Button icon={Copy} onClick={copyInvite}>
              {t('copyLink')}
            </Button>
            <Button kind="line" icon={Share2} onClick={shareInvite}>
              {t('shareInvite')}
            </Button>
          </div>
        </>
      )}
      {referral && (
        <>
          <dl className="mt-1 grid grid-cols-3 gap-3 border-t border-line pt-[18px]">
            {[
              [t('referralInvited'), referral.invitedCount],
              [t('referralPending'), referral.pendingCount],
              [t('referralRewarded'), t('rewardedOf', { count: referral.rewardedCount, max: referral.maxRewards })],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse justify-end gap-1">
                <dt className="text-sm text-mute">{label}</dt>
                <dd className="font-display text-[22px] font-bold">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-[15px] text-mute">{t('referralRule', { count: referral.streakTarget })}</p>
        </>
      )}
    </StackCard>
  );
}

export default function FriendsPage() {
  const t = useTranslations('friends');
  const confirm = useConfirm();
  const { data, isLoading, acceptRequest, declineRequest, removeFriend, blockUser, sendRequest } = useFriendships();
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const id = setTimeout(() => setDebounced(query.trim()), 350);
    return () => clearTimeout(id);
  }, [query]);

  const {
    data: results,
    isFetching: searching,
    refetch: refetchSearch,
  } = useQuery({
    queryKey: ['userSearch', debounced],
    queryFn: () => api.searchUsers(debounced),
    enabled: debounced.length >= 2,
  });

  const onError = (err: any) => toast.error(err?.message || t('actionFailed'));

  const add = (user: FriendUser) =>
    sendRequest.mutate(user.id, {
      onSuccess: () => {
        toast.success(t('requestSent'));
        refetchSearch();
      },
      onError,
    });

  const remove = async (friendshipId: string, friend: FriendUser) => {
    if (await confirm({ title: t('confirmRemoveTitle', { name: nameOf(friend) }), message: t('confirmRemove'), confirmLabel: t('remove'), isDestructive: true })) removeFriend.mutate(friendshipId, { onError });
  };

  const block = async (friend: FriendUser) => {
    if (await confirm({ title: t('confirmBlockTitle', { name: nameOf(friend) }), message: t('confirmBlock'), confirmLabel: t('block'), isDestructive: true })) blockUser.mutate(friend.id, { onError });
  };

  const accepted = data?.accepted ?? [];
  const incoming = data?.incomingRequests ?? [];
  const outgoing = data?.outgoingRequests ?? [];
  const answering = acceptRequest.isPending || declineRequest.isPending;

  return (
    <Page>
      <PageHeader title={t('title')} sub={t('description')} />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-6">
          <div className="flex flex-col gap-2">
            <label htmlFor="find" className="text-[15px] font-semibold">
              {t('findFriends')}
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-mute" aria-hidden="true" />
              <input id="find" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('searchPlaceholder')} autoComplete="off" className={`${inputClass} !px-11`} />
              {searching && <LoaderCircle className="absolute right-3.5 top-3.5 h-5 w-5 animate-spin text-mute" aria-hidden="true" />}
            </div>
            <div aria-live="polite">
              {query.trim().length === 1 && <p className="text-[15px] text-mute">{t('searchHint')}</p>}
              {debounced.length >= 2 && results?.length === 0 && !searching && <p className="text-[15px] text-mute">{t('noResults')}</p>}
              {debounced.length >= 2 && !!results?.length && (
                <Card className="mt-2 !py-1.5">
                  <ul className="divide-y divide-line">
                    {results.map((u) => (
                      <FriendCard key={u.id} user={u}>
                        {u.relationship === 'NONE' ? (
                          <Button kind="soft" icon={UserPlus} className="!min-h-11" onClick={() => add(u)} disabled={sendRequest.isPending}>
                            {t('addFriend')}
                          </Button>
                        ) : (
                          t(`relationship.${u.relationship}`)
                        )}
                      </FriendCard>
                    ))}
                  </ul>
                </Card>
              )}
            </div>
          </div>

          {isLoading ? (
            <Skeleton className="h-64" />
          ) : (
            <>
              {incoming.length > 0 && (
                <Card className="!border-action">
                  <H2 className="text-xl">{t('requestCount', { count: incoming.length })}</H2>
                  <ul className="-mb-2 divide-y divide-line">
                    {incoming.map((r) => (
                      <FriendCard key={r.requestId} user={r.user}>
                        <Button className="!min-h-11" disabled={answering} onClick={() => acceptRequest.mutate(r.requestId, { onError })}>
                          {t('accept')}
                        </Button>
                        <Button kind="line" className="!min-h-11" disabled={answering} onClick={() => declineRequest.mutate(r.requestId, { onError })}>
                          {t('decline')}
                        </Button>
                      </FriendCard>
                    ))}
                  </ul>
                </Card>
              )}

              <Card>
                <H2 className="text-xl">{t('myFriends')}</H2>
                {accepted.length === 0 ? (
                  <p className="mt-2 text-mute">{t('noFriendsYet')}</p>
                ) : (
                  <ul className="-mb-2 divide-y divide-line">
                    {accepted.map((f) => (
                      <FriendCard key={f.friendshipId} user={f.friend}>
                        <IconButton icon={UserMinus} label={t('removeName', { name: nameOf(f.friend) })} disabled={removeFriend.isPending} onClick={() => remove(f.friendshipId, f.friend)} />
                        <IconButton icon={Ban} label={t('blockName', { name: nameOf(f.friend) })} disabled={blockUser.isPending} onClick={() => block(f.friend)} />
                      </FriendCard>
                    ))}
                  </ul>
                )}
              </Card>

              {outgoing.length > 0 && (
                <Card>
                  <H2 className="text-xl">{t('outgoingRequests')}</H2>
                  <ul className="-mb-2 divide-y divide-line">
                    {outgoing.map((r) => (
                      <FriendCard key={r.requestId} user={r.user}>
                        {t('pending')}
                      </FriendCard>
                    ))}
                  </ul>
                </Card>
              )}
            </>
          )}
        </div>

        <InviteCard />
      </div>
    </Page>
  );
}
