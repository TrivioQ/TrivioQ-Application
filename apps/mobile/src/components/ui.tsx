import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Image, KeyboardAvoidingView, Modal, Platform, Pressable, RefreshControl, ScrollView, ScrollViewProps, StyleProp, Text as RNText, TextInput, TextInputProps, TextProps, TextStyle, View, ViewProps, ViewStyle, useWindowDimensions } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import type { ThemeColors } from '../theme/colors';
import { fonts, type } from '../theme/fonts';
import { radius } from '../theme/radius';
import { Check, ChevronRight, Search, X, type LucideIcon } from './icons';

// Shared building blocks, the mobile counterpart of apps/web/src/components/ui.tsx.

// ── Text ──────────────────────────────────────────────────────────────────────

type TextTone = 'ink' | 'mute' | 'accent' | 'hot' | 'bad' | 'actionFg' | 'tileInk' | 'panelFg';

/** All app text goes through here so it gets the app fonts. `header` marks a screen-reader heading. */
export function Text({ variant = 'body', tone = 'ink', header, center, style, ...rest }: TextProps & { variant?: keyof typeof type; tone?: TextTone; header?: boolean; center?: boolean }) {
  const { colors } = useTheme();
  return <RNText accessibilityRole={header ? 'header' : undefined} {...rest} style={[type[variant], { color: colors[tone] }, center && { textAlign: 'center' }, style]} />;
}

/** Inline link inside a sentence. */
export function InlineLink({ onPress, children }: { onPress: () => void; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <RNText accessibilityRole="link" onPress={onPress} style={{ fontFamily: fonts.semibold, color: colors.accent, textDecorationLine: 'underline' }}>
      {children}
    </RNText>
  );
}

// ── Buttons ───────────────────────────────────────────────────────────────────

export type ButtonKind = 'main' | 'line' | 'soft' | 'bad' | 'badFill' | 'inverse' | 'plain';

function buttonColors(kind: ButtonKind, c: ThemeColors) {
  switch (kind) {
    case 'main':
      return { bg: c.action, border: c.action, fg: c.actionFg };
    case 'line':
      return { bg: c.surface, border: c.control, fg: c.ink };
    case 'soft':
      return { bg: c.accentSoft, border: c.accentSoft, fg: c.accent };
    case 'bad':
      return { bg: c.surface, border: c.bad, fg: c.bad };
    case 'badFill':
      return { bg: c.bad, border: c.bad, fg: c.surface };
    case 'inverse':
      return { bg: '#FFFFFF', border: '#FFFFFF', fg: '#0B4F49' };
    case 'plain':
      return { bg: 'transparent', border: 'transparent', fg: c.mute };
  }
}

export interface ButtonProps {
  label: string;
  onPress: () => void;
  kind?: ButtonKind;
  icon?: LucideIcon;
  /** Shows a spinner and blocks presses. */
  busy?: boolean;
  disabled?: boolean;
  /** Smaller height for buttons inside list rows; the touch area stays 44pt. */
  small?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** A disabled button keeps a readable label: muted text on the sunk surface. */
export function Button({ label, onPress, kind = 'main', icon: Icon, busy, disabled, small, accessibilityLabel, style }: ButtonProps) {
  const { colors } = useTheme();
  const c = disabled && !busy ? { bg: colors.sunk, border: colors.line, fg: colors.mute } : buttonColors(kind, colors);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled || !!busy, busy: !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      hitSlop={small ? 4 : undefined}
      style={({ pressed }) => [{ minHeight: small ? 38 : 50, paddingHorizontal: small ? 12 : 18, paddingVertical: small ? 6 : 10, borderRadius: radius.control, borderWidth: 1, borderColor: c.border, backgroundColor: c.bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: pressed ? 0.75 : 1 }, style]}
    >
      {busy ? <ActivityIndicator size="small" color={c.fg} /> : Icon ? <Icon size={small ? 16 : 18} color={c.fg} /> : null}
      <RNText style={{ fontFamily: fonts.semibold, fontSize: small ? 14 : 16, color: c.fg, textAlign: 'center', flexShrink: 1 }}>{label}</RNText>
    </Pressable>
  );
}

export function IconButton({ icon: Icon, label, onPress, tone = 'mute', disabled, style }: { icon: LucideIcon; label: string; onPress: () => void; tone?: TextTone; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [{ width: 44, height: 44, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : pressed ? 0.6 : 1 }, style]}>
      <Icon size={21} color={colors[tone]} />
    </Pressable>
  );
}

/** Text button with a chevron, for "see more" links under or beside a heading. */
export function TextLink({ label, onPress, chevron = true, style }: { label: string; onPress: () => void; chevron?: boolean; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 2, opacity: pressed ? 0.6 : 1 }, style]}>
      <Text variant="smallStrong" tone="accent">
        {label}
      </Text>
      {chevron && <ChevronRight size={17} color={colors.accent} />}
    </Pressable>
  );
}

// ── Surfaces ──────────────────────────────────────────────────────────────────

export function Card({ style, ...rest }: ViewProps) {
  const { colors } = useTheme();
  return <View {...rest} style={[{ backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, padding: 18, gap: 12 }, style]} />;
}

/** The drop card: two tiles stepping up behind the top-right corner, like the logo. */
export function StackCard({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View style={{ paddingTop: 26 }}>
      <View style={{ position: 'absolute', top: 0, right: 22, width: '26%', height: 70, borderRadius: 14, backgroundColor: colors.tileC }} />
      <View style={{ position: 'absolute', top: 13, right: '18%', width: '32%', height: 70, borderRadius: 14, backgroundColor: colors.tileB }} />
      <Card style={[{ gap: 16 }, style]}>{children}</Card>
    </View>
  );
}

export type Tone = 'plain' | 'accent' | 'hot' | 'bad' | 'tileB' | 'tileC' | 'action';

export function toneColors(tone: Tone, c: ThemeColors): { bg: string; fg: string } {
  return {
    plain: { bg: c.sunk, fg: c.mute },
    accent: { bg: c.accentSoft, fg: c.accent },
    hot: { bg: c.hotSoft, fg: c.hot },
    bad: { bg: c.badSoft, fg: c.bad },
    tileB: { bg: c.tileB, fg: c.tileInk },
    tileC: { bg: c.tileC, fg: c.tileInk },
    action: { bg: c.action, fg: c.actionFg },
  }[tone];
}

export function Tag({ label, icon: Icon, tone = 'plain' }: { label: string; icon?: LucideIcon; tone?: Tone }) {
  const { colors } = useTheme();
  const c = toneColors(tone, colors);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: c.bg, borderRadius: radius.tag, paddingHorizontal: 9, paddingVertical: 4, flexShrink: 1 }}>
      {Icon && <Icon size={14} color={c.fg} />}
      <Text variant="captionStrong" numberOfLines={1} style={{ color: c.fg, flexShrink: 1 }}>
        {label}
      </Text>
    </View>
  );
}

/** Small tile holding an icon, used for results and list rows. */
export function IconTile({ icon: Icon, tone = 'plain', size = 38, label }: { icon: LucideIcon; tone?: Tone; size?: number; label?: string }) {
  const { colors } = useTheme();
  const c = toneColors(tone, colors);
  return (
    <View accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label} style={{ width: size, height: size, borderRadius: Math.max(radius.control, size * 0.26), backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon size={Math.round(size * 0.5)} color={c.fg} />
    </View>
  );
}

export function initials(name: string | null | undefined) {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? '?').slice(0, 2);
  return letters.toUpperCase();
}

export function Avatar({ name, src, size = 42, tone = 'plain' }: { name: string | null | undefined; src?: string | null; size?: number; tone?: Tone }) {
  const { colors } = useTheme();
  const shape = { width: size, height: size, borderRadius: size * 0.27 };
  if (src) return <Image source={{ uri: src }} style={shape} accessibilityIgnoresInvertColors />;
  const c = toneColors(tone, colors);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[shape, { backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }]}>
      <RNText allowFontScaling={false} style={{ fontFamily: fonts.displayBold, fontSize: size * 0.36, color: tone === 'plain' ? colors.ink : c.fg }}>
        {initials(name)}
      </RNText>
    </View>
  );
}

/** Tinted message box inside a screen or card. */
export function Notice({ icon: Icon, tone = 'plain', children, style, ...rest }: ViewProps & { icon?: LucideIcon; tone?: Tone }) {
  const { colors } = useTheme();
  const c = toneColors(tone, colors);
  return (
    <View {...rest} style={[{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', backgroundColor: c.bg, borderRadius: radius.option, padding: 14 }, style]}>
      {Icon && <Icon size={20} color={tone === 'plain' ? colors.hot : c.fg} style={{ marginTop: 1 }} />}
      <View style={{ flex: 1, gap: 2 }}>{children}</View>
    </View>
  );
}

// ── Screen layout ─────────────────────────────────────────────────────────────

/** Scrolling screen with the standard margins and spacing. Content is capped at 640pt so tablets stay readable. */
export function Screen({ children, onRefresh, refreshing, form, contentContainerStyle, ...rest }: ScrollViewProps & { onRefresh?: () => void; refreshing?: boolean; /** Has text inputs: keeps the focused one above the keyboard. */ form?: boolean }) {
  const { colors } = useTheme();
  const scroll = (
    <ScrollView
      automaticallyAdjustKeyboardInsets={form}
      style={{ flex: 1, backgroundColor: colors.ground }}
      contentContainerStyle={[screenContent, contentContainerStyle]}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.accent} colors={[colors.accent]} progressBackgroundColor={colors.surface} /> : undefined}
      {...rest}
    >
      {children}
    </ScrollView>
  );
  // iOS adjusts the scroll view itself; Android needs the view above it to shrink.
  return form && Platform.OS === 'android' ? (
    <KeyboardAvoidingView behavior="height" style={{ flex: 1 }}>
      {scroll}
    </KeyboardAvoidingView>
  ) : (
    scroll
  );
}

/** Same margins for FlatList's `contentContainerStyle`. */
export const screenContent: ViewStyle = { flexGrow: 1, width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 18, paddingBottom: 32, gap: 18 };

/** Centred icon, title and text: empty lists, errors and the full-screen states. */
export function EmptyState({ icon, tone = 'accent', title, body, children }: { icon?: LucideIcon; tone?: Tone; title: string; body?: string; children?: React.ReactNode }) {
  return (
    <View style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 48, paddingHorizontal: 24, gap: 8 }}>
      {icon && (
        <View style={{ marginBottom: 10 }}>
          <IconTile icon={icon} tone={tone} size={64} />
        </View>
      )}
      <Text variant="h2" header center>
        {title}
      </Text>
      {body ? (
        <Text tone="mute" center style={{ maxWidth: 380 }}>
          {body}
        </Text>
      ) : null}
      {children ? <View style={{ marginTop: 16, alignSelf: 'stretch', gap: 10 }}>{children}</View> : null}
    </View>
  );
}

/** Tappable list row with an icon, used on Profile. Group rows in a `<Card style={{ padding: 0, gap: 0 }}>`. */
export function LinkRow({ icon, label, value, onPress, first }: { icon: LucideIcon; label: string; value?: string; onPress?: () => void; first?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={value ? `${label}: ${value}` : label} disabled={!onPress} onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: first ? 0 : 1, borderTopColor: colors.line, opacity: pressed ? 0.6 : 1 })}>
      <IconTile icon={icon} size={36} />
      <Text variant="strong" style={{ flex: 1 }}>
        {label}
      </Text>
      {value ? (
        <Text variant="small" tone="mute">
          {value}
        </Text>
      ) : null}
      {onPress && <ChevronRight size={19} color={colors.mute} />}
    </Pressable>
  );
}

/** Centred dialog over a dimmed backdrop. */
/** Two buttons side by side. They stack once the phone's text size is too large for half-width labels. */
export function ButtonRow({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const stacked = useWindowDimensions().fontScale > 1.4;
  return <View style={[{ flexDirection: stacked ? 'column' : 'row', gap: 10 }, style]}>{React.Children.map(children, (child) => child && <View style={stacked ? undefined : { flex: 1 }}>{child}</View>)}</View>;
}

export function Dialog({ visible, onClose, onShow, onDismiss, children, animationType = 'fade' }: { visible: boolean; onClose: () => void; onShow?: () => void; /** iOS only: the dialog has finished closing. */ onDismiss?: () => void; children: React.ReactNode; animationType?: 'fade' | 'slide' }) {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType={animationType} onRequestClose={onClose} onShow={onShow} onDismiss={onDismiss}>
      <View style={{ flex: 1, backgroundColor: colors.scrim, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Card accessibilityViewIsModal style={{ width: '100%', maxWidth: 420, padding: 22 }}>
          {children}
        </Card>
      </View>
    </Modal>
  );
}

// ── Loading ───────────────────────────────────────────────────────────────────

/** Pulsing placeholder block shown while content loads. */
export function Skeleton({ width = '100%', height = 16, style, rounded = radius.card }: { width?: number | `${number}%`; height?: number; style?: StyleProp<ViewStyle>; rounded?: number }) {
  const { colors } = useTheme();
  const opacity = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }), Animated.timing(opacity, { toValue: 0.6, duration: 700, useNativeDriver: true })]));
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return <Animated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ width, height, borderRadius: rounded, backgroundColor: colors.sunk, opacity }, style]} />;
}

/** A stack of card-shaped skeletons for list screens. */
export function SkeletonList({ count = 5, itemHeight = 72 }: { count?: number; itemHeight?: number }) {
  const { colors } = useTheme();
  return (
    <View accessibilityLabel="Loading" accessibilityRole="progressbar" style={{ flex: 1, backgroundColor: colors.ground, padding: 16, gap: 12 }}>
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} height={itemHeight} />
      ))}
    </View>
  );
}

// ── Choices ───────────────────────────────────────────────────────────────────

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
}

/** A small set of mutually exclusive views. */
export function SegmentedControl<T extends string>({ options, value, onChange, style, radio }: { options: SegmentOption<T>[]; value: T; onChange: (v: T) => void; style?: StyleProp<ViewStyle>; radio?: boolean }) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole={radio ? 'radiogroup' : 'tablist'} style={[{ flexDirection: 'row', gap: 4, backgroundColor: colors.sunk, borderRadius: radius.option, padding: 4 }, style]}>
      {options.map(({ value: v, label, icon: Icon }) => {
        const active = v === value;
        const color = active ? colors.ink : colors.mute;
        return (
          <Pressable
            key={v}
            accessibilityRole={radio ? 'radio' : 'tab'}
            accessibilityState={radio ? { checked: active } : { selected: active }}
            accessibilityLabel={label}
            onPress={() => onChange(v)}
            style={{ flex: 1, minHeight: 40, paddingHorizontal: 6, borderRadius: 9, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? colors.surface : 'transparent' }}
          >
            {Icon && <Icon size={16} color={color} />}
            <Text variant="smallStrong" numberOfLines={1} maxFontSizeMultiplier={1.25} style={{ color, flexShrink: 1 }}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Selectable chip used for filters and quick picks. */
export function Chip({ label, selected, onPress, icon: Icon, accessibilityLabel }: { label: string; selected: boolean; onPress: () => void; icon?: LucideIcon; accessibilityLabel?: string }) {
  const { colors } = useTheme();
  const color = selected ? colors.accent : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      hitSlop={{ top: 3, bottom: 3 }}
      style={({ pressed }) => ({ minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 13, borderRadius: radius.control, borderWidth: 1, borderColor: selected ? colors.accent : colors.line, backgroundColor: selected ? colors.accentSoft : colors.surface, opacity: pressed ? 0.7 : 1 })}
    >
      {Icon && <Icon size={16} color={color} />}
      <Text variant="smallStrong" style={{ color }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Horizontal, edge-to-edge row of chips. */
export function ChipRow({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -16, flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
      {children}
    </ScrollView>
  );
}

export function Checkbox({ checked, size = 22 }: { checked: boolean; size?: number }) {
  const { colors } = useTheme();
  return <View style={{ width: size, height: size, borderRadius: 6, borderWidth: checked ? 0 : 1.5, borderColor: colors.control, backgroundColor: checked ? colors.action : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{checked && <Check size={size * 0.7} color={colors.actionFg} strokeWidth={3} />}</View>;
}

// ── Forms ─────────────────────────────────────────────────────────────────────

export const inputStyle = (colors: ThemeColors): TextStyle => ({ minHeight: 50, borderWidth: 1, borderColor: colors.control, borderRadius: radius.control, paddingHorizontal: 14, paddingVertical: 10, fontFamily: fonts.body, fontSize: 16, color: colors.ink, backgroundColor: colors.surface });

export function Field({ label, help, style, ...input }: TextInputProps & { label: string; help?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text variant="smallStrong">{label}</Text>
      <TextInput accessibilityLabel={label} accessibilityHint={help} placeholderTextColor={colors.mute} selectionColor={colors.accent} style={[inputStyle(colors), style]} {...input} />
      {help ? (
        <Text variant="caption" tone="mute">
          {help}
        </Text>
      ) : null}
    </View>
  );
}

export function SearchField({ label, busy, ...input }: TextInputProps & { label: string; busy?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, borderWidth: 1, borderColor: colors.control, borderRadius: radius.control, backgroundColor: colors.surface, paddingHorizontal: 14 }}>
      <Search size={18} color={colors.mute} />
      <TextInput accessibilityLabel={label} placeholder={label} placeholderTextColor={colors.mute} selectionColor={colors.accent} autoCapitalize="none" autoCorrect={false} {...input} style={{ flex: 1, minHeight: 48, paddingVertical: 8, fontFamily: fonts.body, fontSize: 16, color: colors.ink }} />
      {busy && <ActivityIndicator size="small" color={colors.accent} />}
    </View>
  );
}

// ── Quiz options ──────────────────────────────────────────────────────────────

export type OptionState = 'idle' | 'selected' | 'correct' | 'wrong' | 'dim';

/** Answer option. Correct and wrong carry an icon and words, never colour alone. */
export function OptionButton({ index, state, correctLabel, wrongLabel, children, ...press }: { index: number; state: OptionState; correctLabel: string; wrongLabel: string; children: React.ReactNode; accessibilityLabel: string; disabled?: boolean; onPress: () => void; onPressIn?: () => void; onPressOut?: () => void }) {
  const { colors } = useTheme();
  const border = { idle: colors.line, selected: colors.ink, correct: colors.accent, wrong: colors.bad, dim: colors.line }[state];
  const background = { idle: colors.surface, selected: colors.surface, correct: colors.accentSoft, wrong: colors.badSoft, dim: colors.surface }[state];
  const verdict = state === 'correct' ? { icon: Check, label: correctLabel, tone: 'accent' as const } : state === 'wrong' ? { icon: X, label: wrongLabel, tone: 'bad' as const } : null;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!press.disabled, selected: state === 'selected' }} {...press} style={{ minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 13, paddingHorizontal: 13, paddingVertical: 10, borderRadius: radius.option, borderWidth: 2, borderColor: border, backgroundColor: background }}>
      <View style={{ width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: state === 'selected' ? colors.ink : colors.sunk }}>
        <RNText allowFontScaling={false} style={{ fontFamily: fonts.displayBold, fontSize: 15, color: state === 'selected' ? colors.surface : colors.ink }}>
          {String.fromCharCode(65 + index)}
        </RNText>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        {children}
        {verdict && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <verdict.icon size={16} color={colors[verdict.tone]} strokeWidth={2.5} />
            <Text variant="captionStrong" tone={verdict.tone}>
              {verdict.label}
            </Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}
