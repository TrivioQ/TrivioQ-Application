import React, { useState } from 'react';
import { ActivityIndicator, FlatList, LayoutAnimation, Linking, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { useTheme } from '../context/ThemeContext';
import apiClient from '../api/client';
import { ChevronDown, CircleAlert, CircleHelp, Mail } from '../components/icons';
import { Button, Card, EmptyState, Text, screenContent } from '../components/ui';

interface FAQItem {
  id: string;
  question: string;
  answer: string;
}

function FAQAccordionItem({ item }: { item: FAQItem }) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);

  const toggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpanded((prev) => !prev);
  };

  return (
    <Card style={{ padding: 0, gap: 0 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={toggle} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingHorizontal: 16, paddingVertical: 12 }}>
        <Text variant="strong" style={{ flex: 1 }}>
          {item.question}
        </Text>
        <ChevronDown size={19} color={colors.mute} style={{ transform: [{ rotate: expanded ? '180deg' : '0deg' }] }} />
      </Pressable>
      {expanded && (
        <Text tone="mute" style={{ paddingHorizontal: 16, paddingBottom: 16 }}>
          {item.answer}
        </Text>
      )}
    </Card>
  );
}

export default function FaqScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();

  const {
    data: faqs,
    isLoading,
    error,
    refetch,
  } = useQuery<FAQItem[]>({
    queryKey: ['faqs'],
    queryFn: async () => {
      const response = await apiClient.get('/v1/faqs');
      return response.data;
    },
  });

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.ground }}
      contentContainerStyle={[screenContent, { gap: 10 }]}
      data={faqs ?? []}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={
        <View style={{ gap: 2, marginBottom: 6 }}>
          <Text variant="h1" header>
            {t('faq.title')}
          </Text>
          <Text tone="mute">{t('faq.subtitle')}</Text>
        </View>
      }
      renderItem={({ item }) => <FAQAccordionItem item={item} />}
      ListEmptyComponent={
        isLoading ? (
          <ActivityIndicator color={colors.accent} style={{ marginVertical: 40 }} />
        ) : error ? (
          <EmptyState icon={CircleAlert} tone="bad" title={t('faq.error')}>
            <Button kind="line" label={t('common.retry')} onPress={() => refetch()} />
          </EmptyState>
        ) : (
          <EmptyState icon={CircleHelp} title={t('faq.noFaqs')} />
        )
      }
      ListFooterComponent={
        <Card style={{ marginTop: 10 }}>
          <Text variant="h3" header>
            {t('faq.stillHaveQuestions')}
          </Text>
          <Text variant="small" tone="mute">
            {t('faq.contactDesc')}
          </Text>
          <Button kind="line" icon={Mail} label={t('faq.contactSupport')} onPress={() => Linking.openURL('mailto:support@trivioq.com')} />
        </Card>
      }
    />
  );
}
