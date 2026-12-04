import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';

/** Every browser that runs this game reads woff2: drop the woff fallbacks from the font CSS
 *  so the render-blocking stylesheet stays small and the legacy files are never emitted. */
function woff2Only(): Plugin {
  return {
    name: 'woff2-only',
    enforce: 'pre',
    transform(code, id) {
      if (!id.includes('@fontsource') || !id.endsWith('.css')) return null;
      return code.replace(/,\s*url\([^)]*\.woff\)\s*format\('woff'\)/g, '');
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [woff2Only(), preact()],
  build: {
    target: 'es2020',
    assetsInlineLimit: 2048,
    cssCodeSplit: false,
  },
  server: { host: true },
});
