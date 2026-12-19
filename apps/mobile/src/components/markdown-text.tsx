import React from 'react';
import Markdown, { MarkdownIt } from 'react-native-markdown-display';
import { StyleSheet, Linking } from 'react-native';
// The library's pure-JS renderer (MathJax -> react-native-svg). Its native Android/iOS views are built on React
// Native's removed legacy UI manager and don't compile on RN 0.83, so they are excluded in react-native.config.js.
import MathView from 'react-native-math-view/src/fallback';
// Tokenizer only ($…$ → math_inline, $$…$$ → math_block); drawing is done by MathView below. The
// `no-default-renderer` entry is used because the default one has a top-level `await`, which Hermes can't compile.
import markdownItMath from 'markdown-it-math/no-default-renderer';
import { useTheme } from '../context/ThemeContext';

// Only these schemes may be opened from rendered content.
const SAFE_LINK_SCHEMES = new Set(['http', 'https', 'mailto']);

// A regex rather than `new URL()`: React Native's URL polyfill is incomplete.
function isSafeLink(url: string): boolean {
  const match = /^\s*([a-z][a-z0-9+.-]*):/i.exec(url);
  return !!match && SAFE_LINK_SCHEMES.has(match[1].toLowerCase());
}

const markdownItInstance = MarkdownIt({ typographer: true }).use(markdownItMath, { inlineRenderer: (tex: string) => tex, blockRenderer: (tex: string) => tex });

interface MarkdownTextProps {
  children: string;
  /** Override text color (e.g. for option buttons) */
  color?: string;
  /** Scale factor for font sizes (default 1) */
  scale?: number;
}

/**
 * Renders a markdown string in React Native using react-native-markdown-display.
 * Supports GFM-compatible markdown: bold, italic, images, tables, code, and lists.
 * Math formulas (LaTeX) are supported via react-native-math-view.
 */
export function MarkdownText({ children, color, scale = 1 }: MarkdownTextProps) {
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const textColor = color ?? colors.textPrimary;
  const mutedColor = colors.textSecondary;
  const codeBg = isDark ? '#1E293B' : '#F1F5F9';
  const borderColor = isDark ? '#334155' : '#CBD5E1';
  const linkColor = colors.brand;

  const fs = (base: number) => base * scale;

  const styles = StyleSheet.create({
    body: { color: textColor, fontSize: fs(16), lineHeight: fs(24) },
    paragraph: { marginBottom: 6, marginTop: 0 },
    strong: { fontWeight: '700' },
    em: { fontStyle: 'italic' },
    s: { textDecorationLine: 'line-through' },
    // Headings
    heading1: { fontSize: fs(22), fontWeight: '800', marginBottom: 8, color: textColor },
    heading2: { fontSize: fs(19), fontWeight: '700', marginBottom: 6, color: textColor },
    heading3: { fontSize: fs(17), fontWeight: '600', marginBottom: 4, color: textColor },
    // Code
    code_inline: { backgroundColor: codeBg, borderRadius: 4, paddingHorizontal: 4, fontFamily: 'Courier', fontSize: fs(13), color: textColor },
    fence: { backgroundColor: codeBg, borderRadius: 8, padding: 10, fontFamily: 'Courier', fontSize: fs(13), marginVertical: 6, color: textColor },
    code_block: { backgroundColor: codeBg, borderRadius: 8, padding: 10, fontFamily: 'Courier', fontSize: fs(13), marginVertical: 6, color: textColor },
    // Blockquote
    blockquote: { borderLeftWidth: 4, borderLeftColor: colors.brand, paddingLeft: 10, marginVertical: 6, opacity: 0.8 },
    // Lists
    bullet_list: { marginVertical: 4 },
    ordered_list: { marginVertical: 4 },
    list_item: { flexDirection: 'row', marginBottom: 2 },
    bullet_list_icon: { marginRight: 6, color: textColor },
    ordered_list_icon: { marginRight: 6, color: textColor },
    // Tables
    table: { borderWidth: 1, borderColor, marginVertical: 6 },
    thead: { backgroundColor: isDark ? '#1E293B' : '#F8FAFC' },
    th: { padding: 8, fontWeight: '700', borderRightWidth: 1, borderColor, color: textColor },
    td: { padding: 8, borderRightWidth: 1, borderColor, color: textColor },
    tr: { borderBottomWidth: 1, borderColor },
    // HR
    hr: { borderBottomWidth: 1, borderColor, marginVertical: 8 },
    // Images — constrained
    image: { maxWidth: '100%', height: 200, resizeMode: 'contain', borderRadius: 8, marginVertical: 6 },
    // Links
    link: { color: linkColor, textDecorationLine: 'underline' },
    // Muted text
    blockquote_text: { color: mutedColor },
  });

  const rules = {
    math_inline: (node: any) => {
      return <MathView key={node.key} math={node.content} style={{ color: textColor }} />;
    },
    math_block: (node: any) => {
      return <MathView key={node.key} math={node.content} style={{ color: textColor, marginVertical: 8, alignSelf: 'center' }} />;
    },
  };

  return (
    <Markdown
      markdownit={markdownItInstance}
      style={styles}
      rules={rules}
      onLinkPress={(url) => {
        // Content comes from the API (and AI-generated questions): only open web and mail links, never
        // arbitrary schemes such as tel:, sms: or another app's custom URL.
        if (isSafeLink(url)) Linking.openURL(url).catch(() => undefined);
        return false;
      }}
    >
      {children}
    </Markdown>
  );
}
