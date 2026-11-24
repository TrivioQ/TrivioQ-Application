import React, { useLayoutEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, Image } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useConfirm } from '../components/confirm-modal';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/auth-context';
import { api, queryKeys, useMe } from '../api/queries';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner-native';
import { useTheme } from '../context/ThemeContext';
import { ThemeColors } from '../theme/colors';
import { NotificationBell } from '../components/notification-bell';

function getInitials(displayName: string | null, email: string) {
  if (displayName) {
    return displayName
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  }
  return email.slice(0, 2).toUpperCase();
}

export default function ProfileScreen({ navigation }: any) {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const confirm = useConfirm();
  const { colors } = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);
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
      toast.error(
        code === 'FILE_TOO_LARGE' ? t('profile.photoTooLarge') : code === 'UNSUPPORTED_TYPE' ? t('profile.photoUnsupported') : code === 'AVATAR_UPLOAD_DISABLED' ? t('profile.photoUnavailable') : t('profile.photoFailed'),
      );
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

  if (isLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.brand} />
      </View>
    );
  }

  const initials = getInitials(data?.displayName ?? null, data?.email ?? '');
  const isPremium = data?.subscriptionTier === 'PREMIUM';
  const isPlus = data?.subscriptionTier === 'PLUS';
  const isPaid = isPremium || isPlus;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Avatar + name */}
      <View style={styles.avatarSection}>
        {/* Avatar with camera overlay */}
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('profile.changePhoto')} style={styles.avatarWrapper} onPress={handlePickPhoto} disabled={uploading} activeOpacity={0.85}>
          {data?.profilePicture ? (
            <Image source={{ uri: data.profilePicture }} style={styles.avatarImage} accessibilityIgnoresInvertColors />
          ) : (
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
          )}
          {/* Camera edit icon overlay */}
          <View style={styles.cameraOverlay}>{uploading ? <ActivityIndicator size="small" color={colors.onAccent} /> : <Ionicons name="camera" size={14} color={colors.onAccent} />}</View>
        </TouchableOpacity>
        <Text style={styles.displayName}>{data?.displayName ?? data?.username ?? t('common.dashPlaceholder')}</Text>
        <Text style={styles.email}>{data?.email}</Text>
        <View style={[styles.tierBadge, isPaid && styles.tierBadgePremium]}>
          <Text style={[styles.tierText, isPaid && styles.tierTextPremium]}>{isPremium ? t('profile.premiumTier') : isPlus ? t('profile.plusTier') : t('profile.freeTier')}</Text>
        </View>
      </View>

      {/* Stats row */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>🔥 {data?.currentStreak ?? 0}</Text>
          <Text style={styles.statLabel}>{t('profile.streak')}</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statCard}>
          <Text style={styles.statValue}>⭐ {(data?.cumulativeScore ?? 0).toLocaleString()}</Text>
          <Text style={styles.statLabel}>{t('profile.totalScore')}</Text>
        </View>
      </View>

      {/* Menu items */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>{t('profile.account')}</Text>
        {data?.dateOfBirth && (
          <View style={styles.infoItem}>
            <Text style={styles.menuIcon}>🎂</Text>
            <View style={styles.infoTextContainer}>
              <Text style={styles.infoLabel}>{t('profile.dateOfBirth')}</Text>
              <Text style={styles.infoValue}>{data.dateOfBirth}</Text>
            </View>
          </View>
        )}
        <TouchableOpacity accessibilityRole="button" style={styles.menuItem} activeOpacity={0.7} onPress={() => navigation.navigate('Preferences')}>
          <Text style={styles.menuIcon}>⚙️</Text>
          <Text style={styles.menuLabel}>{t('profile.preferences')}</Text>
          <Text style={styles.menuChevron}>›</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={styles.menuItem} activeOpacity={0.7} onPress={() => navigation.navigate('Account')}>
          <Text style={styles.menuIcon}>🔐</Text>
          <Text style={styles.menuLabel}>{t('profile.accountSecurity')}</Text>
          <Text style={styles.menuChevron}>›</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={styles.menuItem} activeOpacity={0.7} onPress={() => navigation.navigate('Notifications')}>
          <Text style={styles.menuIcon}>🔔</Text>
          <Text style={styles.menuLabel}>{t('profile.notifications')}</Text>
          <Text style={styles.menuChevron}>›</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={styles.menuItem} activeOpacity={0.7} onPress={() => navigation.navigate('ScoreHistory')}>
          <Text style={styles.menuIcon}>📊</Text>
          <Text style={styles.menuLabel}>{t('profile.scoreHistory')}</Text>
          <Text style={styles.menuChevron}>›</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>{t('profile.subscription')}</Text>
        <TouchableOpacity accessibilityRole="button" style={[styles.menuItem, styles.upgradeItem]} activeOpacity={0.7} onPress={() => navigation.navigate('Subscription')}>
          <Text style={styles.menuIcon}>👑</Text>
          <Text style={[styles.menuLabel, { color: colors.premium }]}>{isPaid ? t('profile.manageSubscription') : t('profile.upgradePremium')}</Text>
          <Text style={styles.menuChevron}>›</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>{t('profile.help')}</Text>
        <TouchableOpacity accessibilityRole="button" style={styles.menuItem} activeOpacity={0.7} onPress={() => navigation.navigate('FAQ')}>
          <Text style={styles.menuIcon}>❓</Text>
          <Text style={styles.menuLabel}>{t('profile.faq')}</Text>
          <Text style={styles.menuChevron}>›</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionLabel}>{t('profile.legal')}</Text>
        <TouchableOpacity accessibilityRole="button" style={styles.menuItem} activeOpacity={0.7} onPress={() => navigation.navigate('Terms')}>
          <Text style={styles.menuIcon}>📄</Text>
          <Text style={styles.menuLabel}>{t('profile.terms')}</Text>
          <Text style={styles.menuChevron}>›</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={styles.menuItem} activeOpacity={0.7} onPress={() => navigation.navigate('Privacy')}>
          <Text style={styles.menuIcon}>🔒</Text>
          <Text style={styles.menuLabel}>{t('profile.privacy')}</Text>
          <Text style={styles.menuChevron}>›</Text>
        </TouchableOpacity>
      </View>

      {/* Logout */}
      <TouchableOpacity accessibilityRole="button" style={styles.logoutButton} onPress={handleLogout} activeOpacity={0.8}>
        <Text style={styles.logoutText}>{t('profile.signOut')}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.bgPrimary,
    },
    content: {
      paddingBottom: 40,
    },
    centered: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.bgPrimary,
    },

    // Avatar
    avatarSection: {
      alignItems: 'center',
      paddingTop: 32,
      paddingBottom: 24,
      borderBottomWidth: 1,
      borderBottomColor: colors.borderColor,
      marginBottom: 8,
    },
    avatarWrapper: {
      position: 'relative',
      marginBottom: 14,
    },
    avatar: {
      width: 80,
      height: 80,
      borderRadius: 40,
      backgroundColor: colors.brand,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: colors.brand,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.5,
      shadowRadius: 20,
      elevation: 8,
    },
    avatarImage: {
      width: 80,
      height: 80,
      borderRadius: 40,
    },
    cameraOverlay: {
      position: 'absolute',
      bottom: 0,
      right: 0,
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: colors.brand,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: colors.bgPrimary,
    },
    avatarText: {
      fontSize: 28,
      fontWeight: '800',
      color: colors.onAccent,
    },
    displayName: {
      fontSize: 22,
      fontWeight: '800',
      color: colors.textPrimary,
      marginBottom: 4,
    },
    email: {
      fontSize: 13,
      color: colors.textSecondary,
      marginBottom: 12,
    },
    tierBadge: {
      paddingHorizontal: 14,
      paddingVertical: 5,
      borderRadius: 20,
      backgroundColor: colors.bgPrimary,
      borderWidth: 1,
      borderColor: colors.borderColor,
    },
    tierBadgePremium: {
      backgroundColor: colors.purpleAccentFaint,
      borderColor: colors.purpleAccent,
    },
    tierText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.textSecondary,
    },
    tierTextPremium: {
      color: colors.premium,
    },

    // Stats
    statsRow: {
      flexDirection: 'row',
      marginHorizontal: 20,
      marginVertical: 16,
      backgroundColor: colors.bgSecondary,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.borderColor,
      overflow: 'hidden',
    },
    statCard: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 18,
    },
    statDivider: {
      width: 1,
      backgroundColor: colors.borderColor,
    },
    statValue: {
      fontSize: 20,
      fontWeight: '800',
      color: colors.textPrimary,
      marginBottom: 4,
    },
    statLabel: {
      fontSize: 12,
      color: colors.textSecondary,
      fontWeight: '500',
    },

    // Menu sections
    section: {
      marginHorizontal: 20,
      marginTop: 16,
    },
    sectionLabel: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.brand,
      letterSpacing: 1.2,
      textTransform: 'uppercase',
      marginBottom: 10,
      paddingHorizontal: 4,
    },
    menuItem: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.bgSecondary,
      borderRadius: 14,
      padding: 16,
      marginBottom: 8,
      borderWidth: 1,
      borderColor: colors.borderColor,
      gap: 12,
    },
    upgradeItem: {
      borderColor: colors.brandSoft,
      backgroundColor: colors.brandFaint,
    },
    menuIcon: {
      fontSize: 18,
      width: 24,
      textAlign: 'center',
    },
    menuLabel: {
      flex: 1,
      fontSize: 15,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    menuChevron: {
      fontSize: 20,
      color: colors.textSecondary,
    },

    // DOB info row
    infoItem: {
      flexDirection: 'row' as const,
      alignItems: 'center' as const,
      backgroundColor: colors.bgSecondary,
      borderRadius: 14,
      padding: 16,
      marginBottom: 8,
      borderWidth: 1,
      borderColor: colors.borderColor,
      gap: 12,
    },
    infoTextContainer: {
      flex: 1,
    },
    infoLabel: {
      fontSize: 11,
      fontWeight: '600' as const,
      color: colors.textSecondary,
      marginBottom: 2,
      textTransform: 'uppercase' as const,
      letterSpacing: 0.5,
    },
    infoValue: {
      fontSize: 15,
      fontWeight: '600' as const,
      color: colors.textPrimary,
    },

    // Logout
    logoutButton: {
      marginHorizontal: 20,
      marginTop: 28,
      padding: 16,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.error,
      backgroundColor: colors.error + '14',
      alignItems: 'center',
    },
    logoutText: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.error,
    },
  });
