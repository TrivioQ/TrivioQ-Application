// markdown-it-math ships types under an `exports` map that moduleResolution "node" can't see.
declare module 'markdown-it-math/no-default-renderer' {
  const plugin: (md: any, options?: Record<string, unknown>) => void;
  export default plugin;
}
