import { Figtree, Gabarito } from 'next/font/google';

const display = Gabarito({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-display' });
const body = Figtree({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-body' });

/** Put on <html> so `font-display` and `font-sans` resolve everywhere, including dialogs. */
export const fontVariables = `${display.variable} ${body.variable}`;
