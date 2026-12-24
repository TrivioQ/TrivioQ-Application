import React, { useMemo } from 'react';
import Markdown, { MarkdownIt } from 'react-native-markdown-display';
import { StyleSheet, Linking, Platform } from 'react-native';
// The library's pure-JS renderer (MathJax -> react-native-svg). Its native Android/iOS views are built on React
// Native's removed legacy UI manager and don't compile on RN 0.83, so they are excluded in react-native.config.js.
import MathView from 'react-native-math-view/src/fallback';
// Tokenizer only ($…$ → math_inline, $$…$$ → math_block); drawing is done by MathView below. The
// `no-default-renderer` entry is used because the default one has a top-level `await`, which Hermes can't compile.
import markdownItMath from 'markdown-it-math/no-default-renderer';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../theme/fonts';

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
  /** Override text color (e.g. for explanations) */
  color?: string;
  /** Scale factor for font sizes (default 1) */
  scale?: number;
  /** Set in the display face, for question text */
  display?: boolean;
  /** Semibold body text without the trailing paragraph gap, for answer options */
  option?: boolean;
}

/**
 * Renders a markdown string in React Native using react-native-markdown-display.
 * Supports GFM-compatible markdown: bold, italic, images, tables, code, and lists.
 * Math formulas (LaTeX) are supported via react-native-math-view.
 */
export function MarkdownText({ children, color, scale = 1, display, option }: MarkdownTextProps) {
  const { colors } = useTheme();
  const textColor = color ?? colors.ink;

  const styles = useMemo(() => {
    const fs = (base: number) => base * scale;
    // Weights come from the font file, so the library's own bold and italic flags are switched off.
    const face = (fontFamily: string) => ({ fontFamily, fontWeight: 'normal' as const, fontStyle: 'normal' as const });
    const code = { backgroundColor: colors.sunk, borderColor: colors.line, borderRadius: 8, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontSize: fs(14), color: textColor };

    return StyleSheet.create({
      body: { color: textColor, fontFamily: display ? fonts.display : option ? fonts.semibold : fonts.body, fontSize: fs(display ? 22 : 16), lineHeight: fs(display ? 29 : 23) },
      paragraph: { marginBottom: option ? 0 : 6, marginTop: 0 },
      strong: face(display ? fonts.displayBold : fonts.bold),
      em: display ? { fontStyle: 'italic' } : face(fonts.italic),
      s: { textDecorationLine: 'line-through' },
      // Headings
      heading1: { ...face(fonts.displayBold), fontSize: fs(24), lineHeight: fs(30), marginBottom: 8, color: textColor },
      heading2: { ...face(fonts.display), fontSize: fs(20), lineHeight: fs(26), marginBottom: 6, color: textColor },
      heading3: { ...face(fonts.semibold), fontSize: fs(17), lineHeight: fs(23), marginBottom: 4, color: textColor },
      // Code
      code_inline: { ...code, borderRadius: 4, paddingHorizontal: 4, borderWidth: 0 },
      fence: { ...code, padding: 10, marginVertical: 6 },
      code_block: { ...code, padding: 10, marginVertical: 6 },
      // Blockquote
      blockquote: { backgroundColor: 'transparent', borderLeftWidth: 3, borderLeftColor: colors.accent, paddingLeft: 10, marginLeft: 0, marginVertical: 6 },
      // Lists
      bullet_list: { marginVertical: 4 },
      ordered_list: { marginVertical: 4 },
      list_item: { flexDirection: 'row', marginBottom: 2 },
      bullet_list_icon: { marginLeft: 2, marginRight: 8, color: textColor },
      ordered_list_icon: { marginLeft: 2, marginRight: 8, color: textColor },
      // Tables
      table: { borderWidth: 1, borderColor: colors.line, borderRadius: 8, marginVertical: 6 },
      thead: { backgroundColor: colors.sunk },
      th: { ...face(fonts.semibold), padding: 8, color: textColor },
      td: { padding: 8, color: textColor },
      tr: { borderBottomWidth: 1, borderColor: colors.line },
      // HR
      hr: { backgroundColor: colors.line, height: 1, marginVertical: 8 },
      // Images — constrained
      image: { maxWidth: '100%', height: 200, resizeMode: 'contain', borderRadius: 8, marginVertical: 6 },
      // Links
      link: { color: colors.accent, textDecorationLine: 'underline' },
    });
  }, [colors, textColor, scale, display, option]);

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
