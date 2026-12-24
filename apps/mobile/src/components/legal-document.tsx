import React, { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import apiClient from '../api/client';
import { useTheme } from '../context/ThemeContext';
import { FileText } from './icons';
import { MarkdownText } from './markdown-text';
import { Card, EmptyState, Screen } from './ui';

type LegalDoc = { title: string; content: string; version: string; updatedAt: string };

/** Terms and Privacy: the published markdown from the API. */
export function LegalDocument({ slug }: { slug: 'terms' | 'privacy' }) {
  const [doc, setDoc] = useState<LegalDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const { colors } = useTheme();
  const { t } = useTranslation();

  useEffect(() => {
    apiClient
      .get<LegalDoc>(`/v1/legal/${slug}`)
      .then((res) => setDoc(res.data))
      .catch(() => setDoc(null))
      .finally(() => setLoading(false));
  }, [slug]);

  return (
    <Screen>
      {loading ? (
        <ActivityIndicator color={colors.accent} style={{ marginTop: 60 }} />
      ) : doc ? (
        <Card>
          <MarkdownText>{doc.content}</MarkdownText>
        </Card>
      ) : (
        <EmptyState icon={FileText} title={t('legal.unavailableTitle')} body={t('legal.unavailable')} />
      )}
    </Screen>
  );
}
