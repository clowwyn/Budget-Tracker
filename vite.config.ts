import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version?: string;
};
function gitOutput(args: string[]): string {
  try {
    return execFileSync('git', args, { cwd: rootDir, encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
}
const appVersion = pkg.version ?? '0.0.0';
const commitHash =
  gitOutput(['rev-parse', '--short', 'HEAD']) ||
  (process.env.VERCEL_GIT_COMMIT_SHA ?? '').slice(0, 7) ||
  'dev';
const commitName =
  gitOutput(['log', '-1', '--pretty=%s']) || process.env.VERCEL_GIT_COMMIT_MESSAGE || 'Unknown commit';

export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __COMMIT_HASH__: JSON.stringify(commitHash),
    __COMMIT_NAME__: JSON.stringify(commitName),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      // Registered manually in src/main.tsx so the native Android app can skip it.
      injectRegister: null,
      includeAssets: ['favicon.png', 'apple-touch-icon.png', 'bloom-mark.png'],
      manifest: {
        name: 'Bloom Budget — Personal Finance',
        short_name: 'Bloom',
        description:
          'A calm, cloud-backed personal budget tracker for wallets, transactions and monthly bill reminders. Synced securely with Supabase.',
        lang: 'en',
        theme_color: '#0d0c10',
        background_color: '#0d0c10',
        display: 'standalone',
        orientation: 'any',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,webp,woff2,svg,webmanifest}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        navigateFallback: 'index.html',
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    watch: {
      // Keep the dev server out of build output folders (Android Gradle copies
      // the web build into android/app/src/main/assets and intermediates).
      ignored: ['**/android/**', '**/releases/**', '**/mobile/**', '**/dist/**'],
    },
  },
});
