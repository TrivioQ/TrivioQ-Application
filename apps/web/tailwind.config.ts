import type { Config } from 'tailwindcss';

/**
 * Compose a Tailwind color entry that reads from a CSS variable in `globals.css`.
 * The variable holds an RGB triplet; Tailwind replaces `<alpha-value>` with the
 * opacity at usage sites (e.g. `bg-action/40` → `rgb(var(--action) / 0.4)`).
 */
const varColor = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        ground: varColor('ground'),
        surface: varColor('surface'),
        sunk: varColor('sunk'),
        line: varColor('line'),
        control: varColor('control'),
        ink: varColor('ink'),
        mute: varColor('mute'),
        action: { DEFAULT: varColor('action'), fg: varColor('action-fg') },
        accent: { DEFAULT: varColor('accent'), soft: varColor('accent-soft') },
        hot: { DEFAULT: varColor('hot'), soft: varColor('hot-soft') },
        bad: { DEFAULT: varColor('bad'), soft: varColor('bad-soft') },
        tile: { b: varColor('tile-b'), c: varColor('tile-c'), ink: varColor('tile-ink') },
        panel: varColor('panel'),
      },
      fontFamily: {
        sans: ['var(--font-body)', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '18px',
        option: '12px',
        control: '10px',
        tag: '7px',
      },
    },
  },
  plugins: [require('@tailwindcss/typography')],
};
export default config;
