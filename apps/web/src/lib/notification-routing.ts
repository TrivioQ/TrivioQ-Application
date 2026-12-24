import { Bell, Clock3, Flame, Gem, Gift, Megaphone, MessageCircle, Users, Zap, type LucideIcon } from 'lucide-react';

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

/** Where a notification should take the user (drop → dashboard, rank → leaderboard). */
export function notificationHref(data: Record<string, any> | null | undefined): string | null {
  if (!data) return null;
  if (data.dropId || data.screen === 'home') return '/dashboard';
  if (data.screen === 'leaderboard') return '/leaderboard';
  return null;
}
