/**
 * Resolves the `system` theme before first paint. The server knows an explicit
 * light/dark choice from the cookie, but not what the device prefers.
 */
export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: "(function(){var c=document.documentElement.classList;if(!c.contains('light')&&!c.contains('dark'))c.add(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')})()" }} />;
}
