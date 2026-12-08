import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { execSync } from 'node:child_process';

/** Which edition this is, for the title screen: the commit and its time in Korea (the build time if git is absent). */
function edition() {
  const git = (cmd: string) => { try { return execSync(cmd, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } };
  const commit = git('git rev-parse --short=7 HEAD');
  const when = new Date(git('git log -1 --format=%cI') || Date.now());
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(when).map((x) => [x.type, x.value]));
  return { commit, time: `${p.year}.${p.month}.${p.day} ${p.hour}:${p.minute}` };
}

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

const GOOGLE_FONTS =
  'https://fonts.googleapis.com/css2?family=Nanum+Myeongjo:wght@400;800&family=IM+Fell+English:ital@0;1&family=IM+Fell+English+SC&display=swap';

/** `--mode artifact`: a build for hosts that serve fonts from Google Fonts and allow no service worker. */
function artifactHost(): Plugin {
  return {
    name: 'artifact-host',
    enforce: 'pre',
    resolveId(id) { return id.startsWith('@fontsource/') ? '\0empty-font.css' : null; },
    load(id) { return id === '\0empty-font.css' ? '' : null; },
    transformIndexHtml(html) {
      return html
        .replace(/\s*<link rel="(manifest|icon|apple-touch-icon)"[^>]*>/g, '')
        .replace('</title>', `</title>\n    <link rel="preconnect" href="https://fonts.googleapis.com" />\n    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />\n    <link rel="stylesheet" href="${GOOGLE_FONTS}" />`);
    },
  };
}

const EDITION = edition();
/** version.json beside the page: the app compares it with its own edition to find a new version. */
function versionFile(): Plugin {
  return { name: 'version-file', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify(EDITION) }); } };
}

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [mode === 'artifact' ? artifactHost() : woff2Only(), preact(), ...(mode === 'artifact' ? [] : [versionFile()])],
  define: { __EDITION__: JSON.stringify(EDITION) },
  publicDir: mode === 'artifact' ? false : 'public',
  build: {
    target: 'es2020',
    assetsInlineLimit: 2048,
    cssCodeSplit: false,
    outDir: mode === 'artifact' ? 'dist-artifact' : 'dist',
  },
  server: { host: true },
}));
