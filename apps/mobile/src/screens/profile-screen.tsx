import React, { useLayoutEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useConfirm } from '../components/confirm-modal';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/auth-context';
import { api, queryKeys, useMe } from '../api/queries';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner-native';
import { useTheme } from '../context/ThemeContext';
import { radius } from '../theme/radius';
import { Bell, Cake, Camera, ChartColumn, CircleHelp, FileText, Flame, Gem, KeyRound, LogOut, ShieldCheck, SlidersHorizontal, Star, type LucideIcon } from '../components/icons';
import { Avatar, Button, Card, LinkRow, Screen, SkeletonList, Tag, Text } from '../components/ui';
import { NotificationBell } from '../components/notification-bell';

export default function ProfileScreen({ navigation }: any) {
  const { t, i18n } = useTranslation();
  const { logout } = useAuth();
  const confirm = useConfirm();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [uploading, setUploading] = useState(false);
  const { data, isLoading } = useMe();

  const handlePickPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      toast.error(t('profile.photoPermission'));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5, // a 1:1 crop at half quality stays well under the 2 MB server limit
    });
    const asset = !result.canceled ? result.assets[0] : undefined;
    if (!asset) return;

    setUploading(true);
    try {
      // The picker re-encodes to JPEG (or PNG for some sources); read the real bytes so the signed
      // size and type match exactly what we upload.
      const blob = await (await fetch(asset.uri)).blob();
      const contentType = blob.type || 'image/jpeg';
      const { uploadUrl, key, headers } = await api.avatarUploadUrl(contentType, blob.size);
      const put = await fetch(uploadUrl, { method: 'PUT', headers, body: blob });
      if (!put.ok) throw new Error(`Upload failed (${put.status})`);
      await api.confirmAvatar(key);
      await queryClient.invalidateQueries({ queryKey: queryKeys.me });
      toast.success(t('profile.photoUpdated'));
    } catch (error: any) {
      const code = error?.response?.data?.error;
      toast.error(code === 'FILE_TOO_LARGE' ? t('profile.photoTooLarge') : code === 'UNSUPPORTED_TYPE' ? t('profile.photoUnsupported') : code === 'AVATAR_UPLOAD_DISABLED' ? t('profile.photoUnavailable') : t('profile.photoFailed'));
    } finally {
      setUploading(false);
    }
  };

  // Set up header right with notification bell
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => <NotificationBell navigation={navigation} />,
    });
  }, [navigation]);

  const handleLogout = async () => {
    const ok = await confirm({
      title: t('profile.signOutAlertTitle'),
      message: t('profile.signOutAlertBody'),
      confirmLabel: t('profile.signOutConfirm'),
      cancelLabel: t('common.cancel'),
      isDestructive: true,
    });
    if (ok) logout();
  };

  if (isLoading) return <SkeletonList count={4} itemHeight={120} />;

  const name = data?.displayName ?? data?.username ?? t('common.dashPlaceholder');
  const tier = data?.subscriptionTier ?? 'FREE';
  const group = { padding: 0, gap: 0, overflow: 'hidden' } as const;

  return (
    <Screen>
      <Card style={{ gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('profile.changePhoto')} accessibilityState={{ busy: uploading }} onPress={handlePickPhoto} disabled={uploading} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
            <Avatar name={name} src={data?.profilePicture} size={76} tone="accent" />
            <View style={{ position: 'absolute', right: -6, bottom: -6, width: 32, height: 32, borderRadius: radius.control, borderWidth: 3, borderColor: colors.surface, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center' }}>{uploading ? <ActivityIndicator size="small" color={colors.actionFg} /> : <Camera size={15} color={colors.actionFg} />}</View>
          </Pressable>
          <View style={{ flex: 1, gap: 3 }}>
            <Text variant="h2" header numberOfLines={2}>
              {name}
            </Text>
            {data?.email ? (
              <Text variant="small" tone="mute" numberOfLines={1}>
                {data.email}
              </Text>
            ) : null}
            <View style={{ flexDirection: 'row', marginTop: 4 }}>
              <Tag label={t(`profile.tier.${tier}`)} tone={tier === 'FREE' ? 'plain' : 'accent'} icon={tier === 'FREE' ? undefined : Gem} />
            </View>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <ProfileStat icon={Flame} tone="hot" value={data?.currentStreak ?? 0} label={t('home.inARow')} />
          <ProfileStat icon={Star} tone="accent" value={data?.cumulativeScore ?? 0} label={t('home.points')} />
        </View>
      </Card>

      <Card style={group}>
        <LinkRow first icon={SlidersHorizontal} label={t('profile.preferences')} onPress={() => navigation.navigate('Preferences')} />
        <LinkRow icon={ChartColumn} label={t('profile.scoreHistory')} onPress={() => navigation.navigate('ScoreHistory')} />
        <LinkRow icon={Bell} label={t('profile.notifications')} onPress={() => navigation.navigate('Notifications')} />
        <LinkRow icon={Gem} label={t('profile.plan')} onPress={() => navigation.navigate('Subscription')} />
        <LinkRow icon={KeyRound} label={t('profile.accountSecurity')} onPress={() => navigation.navigate('Account')} />
        {data?.dateOfBirth ? <LinkRow icon={Cake} label={t('profile.dateOfBirth')} value={formatBirthDate(data.dateOfBirth, i18n.language)} /> : null}
      </Card>

      <Card style={group}>
        <LinkRow first icon={CircleHelp} label={t('profile.faq')} onPress={() => navigation.navigate('FAQ')} />
        <LinkRow icon={FileText} label={t('profile.terms')} onPress={() => navigation.navigate('Terms')} />
        <LinkRow icon={ShieldCheck} label={t('profile.privacy')} onPress={() => navigation.navigate('Privacy')} />
      </Card>

      <Button kind="bad" icon={LogOut} label={t('profile.signOut')} onPress={handleLogout} />
    </Screen>
  );
}

/** The API sends the date as "YYYY-MM-DD" or an ISO time at midnight UTC; format it in UTC so it can't shift by a day. */
function formatBirthDate(value: string, locale: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function ProfileStat({ icon: Icon, value, label, tone }: { icon: LucideIcon; value: number; label: string; tone: 'hot' | 'accent' }) {
  const { colors } = useTheme();
  return (
    <View accessible accessibilityLabel={`${value.toLocaleString()} ${label}`} style={{ flex: 1, padding: 14, borderRadius: radius.option, backgroundColor: tone === 'hot' ? colors.hotSoft : colors.accentSoft }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
        <Icon size={20} color={colors[tone]} />
        <Text variant="h2" tone={tone}>
          {value.toLocaleString()}
        </Text>
      </View>
      <Text variant="small" tone={tone}>
        {label}
      </Text>
    </View>
  );
}
