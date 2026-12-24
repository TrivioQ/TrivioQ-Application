/**
 * CSS-variable colours for places Tailwind utilities cannot reach, such as the
 * `fill` and `stroke` of Recharts SVG. The browser resolves the variable at paint
 * time, so charts follow the active theme. The tokens live in `globals.css`.
 */
export const cssColor = (token: string, alpha = 1): string => `rgb(var(--${token}) / ${alpha})`;
