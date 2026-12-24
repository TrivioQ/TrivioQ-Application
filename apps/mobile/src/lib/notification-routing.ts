import { Bell, Clock3, Flame, Gem, Gift, Megaphone, MessageCircle, Users, Zap, type LucideIcon } from '../components/icons';

const ICONS: Record<string, LucideIcon> = {
  TRIVIA_DROP: Zap,
  SYSTEM_ANNOUNCEMENT: Megaphone,
  SUBSCRIPTION_REMINDER: Clock3,
  OFFER_PROMOTION: Gift,
  CREDIT_ALERT: Gem,
  ADMIN_MESSAGE: MessageCircle,
  SOCIAL_ACTIVITY: Users,
  STREAK_REMINDER: Flame,
};

export const notificationIcon = (type: string): LucideIcon => ICONS[type] ?? Bell;

/**
 * Opens the screen a notification points at (drop, leaderboard, home). Works
 * from any screen inside the tab navigator. Returns false if there's no target.
 */
export function openNotificationTarget(navigation: any, data: Record<string, any> | null | undefined): boolean {
  if (!navigation || !data) return false;
  // Walk up to the tab navigator so nested stacks can reach sibling tabs.
  const root = navigation.getParent?.() ?? navigation;
  if (data.dropId) {
    root.navigate('Home', { screen: 'DropActive', initial: false, params: { dropId: data.dropId } });
    return true;
  }
  if (data.screen === 'leaderboard') {
    root.navigate('Leaderboard');
    return true;
  }
  if (data.screen === 'home') {
    root.navigate('Home', { screen: 'HomeDashboard' });
    return true;
  }
  return false;
}
