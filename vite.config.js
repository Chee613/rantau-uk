import { defineConfig } from 'vite';

/** Inline the (small) stylesheet into index.html so it does not block first paint. */
function inlineCss() {
  return {
    name: 'inline-css',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const html = bundle['index.html'];
      if (!html) return;
      for (const file of Object.values(bundle)) {
        if (!file.fileName.endsWith('.css')) continue;
        const tag = new RegExp(`<link[^>]*href="/${file.fileName}"[^>]*>`);
        if (tag.test(html.source)) {
          html.source = html.source.replace(tag, () => `<style>${file.source}</style>`);
          Reflect.deleteProperty(bundle, file.fileName);
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [inlineCss()],
  build: {
    target: 'es2020',
    cssCodeSplit: false,
    sourcemap: true,
    chunkSizeWarningLimit: 800,
  },
});
