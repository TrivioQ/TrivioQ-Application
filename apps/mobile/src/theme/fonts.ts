import Figtree_400Regular from '@expo-google-fonts/figtree/400Regular/Figtree_400Regular.ttf';
import Figtree_400Regular_Italic from '@expo-google-fonts/figtree/400Regular_Italic/Figtree_400Regular_Italic.ttf';
import Figtree_500Medium from '@expo-google-fonts/figtree/500Medium/Figtree_500Medium.ttf';
import Figtree_600SemiBold from '@expo-google-fonts/figtree/600SemiBold/Figtree_600SemiBold.ttf';
import Figtree_700Bold from '@expo-google-fonts/figtree/700Bold/Figtree_700Bold.ttf';
import Gabarito_600SemiBold from '@expo-google-fonts/gabarito/600SemiBold/Gabarito_600SemiBold.ttf';
import Gabarito_700Bold from '@expo-google-fonts/gabarito/700Bold/Gabarito_700Bold.ttf';

/** Loaded in App.tsx while the splash screen is up. Files are imported one by one so unused weights stay out of the bundle. */
export const fontFiles = { Figtree_400Regular, Figtree_400Regular_Italic, Figtree_500Medium, Figtree_600SemiBold, Figtree_700Bold, Gabarito_600SemiBold, Gabarito_700Bold };

/**
 * Each weight is its own family. Set `fontFamily` from here and never `fontWeight`: Android would
 * thicken an already bold file, and iOS would look for a weight that the family doesn't have.
 */
export const fonts = {
  body: 'Figtree_400Regular',
  italic: 'Figtree_400Regular_Italic',
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
  /** Gabarito, for titles, questions and big numbers */
  display: 'Gabarito_600SemiBold',
  displayBold: 'Gabarito_700Bold',
} as const;

/** Text styles used by `<Text variant>`. */
export const type = {
  h1: { fontFamily: fonts.displayBold, fontSize: 28, lineHeight: 33 },
  h2: { fontFamily: fonts.display, fontSize: 21, lineHeight: 26 },
  h3: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22 },
  number: { fontFamily: fonts.displayBold, fontSize: 32, lineHeight: 38 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  strong: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21 },
  smallStrong: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 21 },
  caption: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  captionStrong: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
} as const;
