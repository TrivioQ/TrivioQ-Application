// Mobile colour tokens.
//
// React Native can't read CSS custom properties, so this module is the source of truth on mobile.
// Names and values mirror the web tokens in `apps/web/src/app/globals.css` (ground, surface, sunk,
// line, …), so a colour change should be made in both places.
//
// Text pairs that meet WCAG AA (4.5:1) in both themes: ink / mute on ground, surface and sunk;
// accent on surface and accentSoft; hot on surface and hotSoft; bad on surface and badSoft;
// actionFg on action; tileInk on tileB and tileC; panelFg on panel.

export interface ThemeColors {
  // Surfaces
  ground: string; // screen background
  surface: string; // cards, headers, tab bar
  sunk: string; // tracks, tags and quiet tiles inside a card
  line: string; // card borders and dividers
  control: string; // borders of inputs and outlined buttons

  // Text
  ink: string;
  mute: string;

  // Teal: `action` fills buttons, `accent` is for text, icons and correct answers
  action: string;
  actionFg: string;
  accent: string;
  accentSoft: string;

  // Orange: streaks and the timer
  hot: string;
  hotSoft: string;

  // Red: wrong answers, errors and destructive actions
  bad: string;
  badSoft: string;

  // The stacked tiles from the logo, also used on the podium
  tileB: string;
  tileC: string;
  tileInk: string;

  // Deep teal panel (invites, share card)
  panel: string;
  panelFg: string;

  // Backdrop behind dialogs
  scrim: string;
}

export const lightColors: ThemeColors = {
  ground: '#F1F5F5',
  surface: '#FFFFFF',
  sunk: '#E7EDED',
  line: '#D6DFDE',
  control: '#7A8A88',

  ink: '#10201F',
  mute: '#4F605E',

  action: '#0B6B62',
  actionFg: '#FFFFFF',
  accent: '#0B6B62',
  accentSoft: '#DAEEEB',

  hot: '#B0380A',
  hotSoft: '#FDE8DD',

  bad: '#B3123F',
  badSoft: '#FBE4EA',

  tileB: '#FF8A3D',
  tileC: '#FFC9A8',
  tileInk: '#2B1003',

  panel: '#0B4F49',
  panelFg: '#FFFFFF',

  scrim: 'rgba(8, 20, 19, 0.55)',
};

export const darkColors: ThemeColors = {
  ground: '#0C1616',
  surface: '#142222',
  sunk: '#1D2F2E',
  line: '#2A3E3D',
  control: '#748C8A',

  ink: '#EAF2F1',
  mute: '#A3B6B4',

  action: '#4FD1BF',
  actionFg: '#06231F',
  accent: '#6FDDCD',
  accentSoft: '#13403B',

  hot: '#FF9D6B',
  hotSoft: '#3B2217',

  bad: '#FF93A9',
  badSoft: '#401A25',

  tileB: '#F07A30',
  tileC: '#F2B48E',
  tileInk: '#2B1003',

  panel: '#0F3A36',
  panelFg: '#FFFFFF',

  scrim: 'rgba(0, 0, 0, 0.65)',
};
