import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CATEGORY_BUNDLES, MIN_CATEGORIES, categoriesInBundle, pickBalancedCategories } from '@trivioq/shared-types';
import { useTheme } from '../context/ThemeContext';
import { radius } from '../theme/radius';
import type { CategoryOption } from '../api/queries';
import { Check, CircleAlert, Clapperboard, FlaskConical, Globe, Shirt, Volleyball, WandSparkles, type LucideIcon } from './icons';
import { Button, ButtonRow, Checkbox, Chip, SearchField, Text } from './ui';

const BUNDLE_ICONS: Record<string, LucideIcon> = { science: FlaskConical, popCulture: Clapperboard, historyGeo: Globe, sports: Volleyball, lifestyle: Shirt };

/**
 * Multi-select category picker with search, topic bundles and a "pick for me"
 * shortcut, so reaching the 30-category minimum on a phone isn't a chore.
 */
export function CategoryPicker({ options, selected, onChange }: { options: CategoryOption[]; selected: string[]; onChange: (names: string[]) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((c) => c.name.toLowerCase().includes(q)) : options;
  }, [options, query]);

  const bundles = useMemo(() => CATEGORY_BUNDLES.map((b) => ({ ...b, names: categoriesInBundle(b, options) })).filter((b) => b.names.length > 0), [options]);

  const toggle = (name: string) => {
    const next = new Set(selectedSet);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    onChange(Array.from(next));
  };

  const toggleBundle = (names: string[]) => {
    const allIn = names.every((n) => selectedSet.has(n));
    const next = new Set(selectedSet);
    names.forEach((n) => (allIn ? next.delete(n) : next.add(n)));
    onChange(Array.from(next));
  };

  const allSelected = options.length > 0 && selected.length === options.length;
  const meetsMin = selected.length >= Math.min(MIN_CATEGORIES, options.length);

  return (
    <View style={{ gap: 14 }}>
      <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
        {meetsMin ? <Check size={18} color={colors.accent} strokeWidth={2.6} /> : <CircleAlert size={18} color={colors.hot} />}
        <Text variant="smallStrong" tone={meetsMin ? 'accent' : 'hot'}>
          {t('categories.selectedCount', { count: selected.length, min: MIN_CATEGORIES })}
        </Text>
      </View>
      <ButtonRow>
        <Button small kind="soft" icon={WandSparkles} label={t('categories.pickForMe')} onPress={() => onChange(pickBalancedCategories(options, MIN_CATEGORIES))} />
        <Button small kind="line" label={allSelected ? t('categories.clearAll') : t('categories.selectAll')} onPress={() => onChange(allSelected ? [] : options.map((c) => c.name))} />
      </ButtonRow>

      <View style={{ gap: 8 }}>
        <Text variant="smallStrong">{t('categories.bundles')}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {bundles.map((b) => (
            <Chip key={b.id} icon={BUNDLE_ICONS[b.id]} label={`${t(`categories.bundle.${b.id}`)} (${b.names.length})`} accessibilityLabel={`${t(`categories.bundle.${b.id}`)}, ${b.names.length}`} selected={b.names.every((n) => selectedSet.has(n))} onPress={() => toggleBundle(b.names)} />
          ))}
        </View>
      </View>

      <SearchField label={t('categories.search')} value={query} onChangeText={setQuery} />

      <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{ maxHeight: 340, borderWidth: 1, borderColor: colors.line, borderRadius: radius.option, backgroundColor: colors.surface }}>
        {filtered.map((c, i) => {
          const isOn = selectedSet.has(c.name);
          return (
            <Pressable key={c.id} accessibilityRole="checkbox" accessibilityState={{ checked: isOn }} accessibilityLabel={c.name} onPress={() => toggle(c.name)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
              <Checkbox checked={isOn} />
              <Text style={{ flex: 1 }}>{c.name}</Text>
            </Pressable>
          );
        })}
        {filtered.length === 0 && (
          <Text variant="small" tone="mute" center style={{ padding: 18 }}>
            {t('categories.noMatch')}
          </Text>
        )}
      </ScrollView>
    </View>
  );
}
