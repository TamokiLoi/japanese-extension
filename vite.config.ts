import { fileURLToPath } from "node:url";
import { rm } from "node:fs/promises";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { crx } from "@crxjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import manifest from "./manifest.config.ts";

// public/images/it-book/ (~26MB of scanned page images, see
// ItBookLessonsScreen.tsx's "Ảnh trang sách gốc") is web-dashboard-only --
// IT Book has no popup UI at all (App.tsx's fallback message). `public/` has
// no per-build-target filtering in Vite, so both builds copy it verbatim by
// default; this deletes it from the extension's dist/ right after Vite
// copies public/ there, so the Chrome package doesn't ship 26MB nobody in
// the popup can ever reach. No-op for the pages build (the images are the
// whole point there).
function pruneItBookImagesFromExtensionBuild(): Plugin {
  return {
    name: "prune-it-book-images",
    apply: "build",
    closeBundle: async () => {
      await rm("dist/images/it-book", { recursive: true, force: true });
    },
  };
}

// The per-question JLPT listening preview is a web-only QA page. Keep its
// audio available in the GitHub Pages build without bundling 25MB of clips
// into the browser extension package.
function pruneListeningPreviewFromExtensionBuild(): Plugin {
  return {
    name: "prune-listening-preview",
    apply: "build",
    closeBundle: async () => {
      await rm("dist/audio-preview", { recursive: true, force: true });
    },
  };
}

// GH_PAGES=true switches to the static-site build for GitHub Pages: no
// crx() (that plugin assumes a manifest.json + service worker + chrome.*
// APIs, none of which exist on a plain web page -- src/platform/ is what
// lets the same src/popup/** work without it), a GitHub Pages project-repo
// base path (served under /<repo>/, not /), and a separate outDir so
// `npm run build` (extension) and `npm run build:pages` (web) never clobber
// each other's output.
//
// tailwindcss() is likewise pages-only: the new src/web/** dashboard (see
// src/web/README) is the only tree that uses Tailwind, and it's reached
// exclusively via a dynamic import gated on isExtensionRuntime() (see
// src/platform/runtime.ts), so the extension build never even requests the
// Tailwind-processed CSS chunk. Keeping the plugin out of that build entirely
// avoids scanning src/popup/** for Tailwind classes it doesn't use.
const isPages = process.env.GH_PAGES === "true";
const pagesBase = "/japanese-extension/";

const pwa = VitePWA({
  // Keep the current study screen open until the user chooses to apply an
  // available update. A waiting worker can still be activated immediately
  // by the existing stale-chunk recovery path after a hard import failure.
  registerType: "prompt",
  // Register from the HTML shell before the app's dynamically imported
  // screens load. If an older app shell is missing one of its lazy chunks,
  // PWA registration must still run so the replacement worker can take over.
  injectRegister: "script",
  manifest: {
    id: pagesBase,
    name: "Nihongo Nin - Học Tiếng Nhật",
    short_name: "Nihongo Nin",
    description: "Ứng dụng học tiếng Nhật và luyện thi JLPT.",
    lang: "vi",
    start_url: pagesBase,
    scope: pagesBase,
    display: "standalone",
    launch_handler: { client_mode: "focus-existing" },
    background_color: "#fafafa",
    theme_color: "#fafafa",
    icons: [
      {
        src: "icons/pwa-192x192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "icons/pwa-512x512.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "icons/maskable-icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  },
  includeAssets: [
    "icons/favicon.ico",
    "icons/apple-touch-icon-180x180.png",
    "icons/icon48.png",
    "icons/icon128.png",
  ],
  workbox: {
    // Apply updates only from the visible PWA prompt, or the explicit
    // recovery path in index.html if a removed lazy chunk fails to load.
    skipWaiting: false,
    clientsClaim: true,
    importScripts: ["pwa-update-migration.js"],
    // Precache only the app shell and its startup dependencies. The app has
    // large, lazy-loaded learning datasets; caching every built chunk would
    // make first install unnecessarily large.
    globPatterns: [
      "index.html",
      "assets/index-*.{js,css}",
      "assets/WebApp-*.{js,css}",
      "assets/storage-*.js",
      "assets/*.woff2",
    ],
    // These are standalone static preview pages in `public/`, not SPA routes.
    // Without the denylist, a PWA-controlled navigation serves the cached
    // app shell for the preview URL, whose hashed app chunks may then 404.
    navigateFallbackDenylist: [/^\/japanese-extension\/audio-preview(?:\/|$)/],
    runtimeCaching: [
      {
        // Stroke paths are split by JLPT level and loaded only when a user
        // opens the writing panel for a Kanji. Cache each small set after use
        // so that level remains available offline without growing install size.
        urlPattern: /\/kanji-strokes\/n[1-5]\.json$/i,
        handler: "StaleWhileRevalidate",
        options: {
          cacheName: "kanji-stroke-data",
          expiration: { maxEntries: 5, maxAgeSeconds: 180 * 24 * 60 * 60 },
        },
      },
      {
        urlPattern: /\/japanese-extension\/assets\/.*\.(?:js|css|woff2?)$/,
        handler: "StaleWhileRevalidate",
        options: {
          cacheName: "app-resources",
          expiration: { maxEntries: 1000, maxAgeSeconds: 30 * 24 * 60 * 60 },
        },
      },
      {
        // Lesson diagrams from the N3 exam-tips module are fetched only when
        // their lesson is opened; cache each visited image for offline review
        // without precaching the entire source-deck image set.
        urlPattern: /\/japanese-extension\/assets\/exam-tips\/.*\.(?:png|jpe?g|webp|svg)$/i,
        handler: "StaleWhileRevalidate",
        options: {
          cacheName: "exam-tips-images",
          expiration: { maxEntries: 100, maxAgeSeconds: 90 * 24 * 60 * 60 },
        },
      },
      {
        // Kanji Look and Learn illustrations are fetched only for selected
        // book entries. Cache viewed WebP crops for offline study; do not add
        // the full source image set to the PWA precache.
        urlPattern: /\/japanese-extension\/assets\/(?:b1|b2|b3)-\d+-.*\.webp$/i,
        handler: "CacheFirst",
        options: {
          cacheName: "kanji-book-images",
          expiration: { maxEntries: 1500, maxAgeSeconds: 180 * 24 * 60 * 60 },
        },
      },
    ],
    cleanupOutdatedCaches: true,
  },
});

// Vite injects the Pages app's extracted entry stylesheet in <head>. A
// render-blocking CSS request there prevents the browser from painting even
// index.html's self-contained splash until the stylesheet has downloaded.
// Make that stylesheet load asynchronously, then keep the splash up until
// both the app and its styles are ready (see index.html's splash observer).
function deferPagesStylesheet(): Plugin {
  return {
    name: "defer-pages-stylesheet",
    enforce: "post",
    transformIndexHtml(html) {
      return html.replace(/<link\b[^>]*>/g, (tag) => {
        if (!tag.includes('rel="stylesheet"') || tag.includes("data-app-stylesheet")) return tag;
        return tag
          .replace('rel="stylesheet"', 'rel="stylesheet" media="print" data-app-stylesheet')
          .replace(
            />$/,
            " onload=\"this.media='all';this.dataset.ready='true';window.dispatchEvent(new Event('nihongo:app-styles-loaded'))\" onerror=\"window.dispatchEvent(new Event('nihongo:app-styles-error'))\">",
          );
      });
    },
  };
}

export default defineConfig({
  base: isPages ? pagesBase : "/",
  plugins: isPages
    ? [react(), tailwindcss(), pwa, deferPagesStylesheet()]
    : [react(), crx({ manifest }), pruneItBookImagesFromExtensionBuild(), pruneListeningPreviewFromExtensionBuild()],
  // "@/*" -> src/web/* -- see the tsconfig.json comment; shadcn/ui's
  // generated components (src/web/components/ui/**) import each other and
  // ./lib/utils this way. Harmless for the extension build: it's just an
  // import-path resolution rule, nothing under src/popup/** uses it.
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src/web", import.meta.url)),
    },
  },
  build: {
    outDir: isPages ? "dist-pages" : "dist",
  },
  // Build output can be large (including audio files) and is never source
  // input. Watching it makes the dev server reload for its own build output
  // and can crash on Windows with EBUSY while a build is replacing files.
  server: {
    watch: {
      ignored: ["**/dist/**", "**/dist-pages/**"],
    },
  },
  // Inlined as a literal boolean at build time (see src/vite-env.d.ts for the
  // type). main.tsx guards the src/web/ dynamic import behind this so
  // esbuild/Rollup can dead-code-eliminate the whole `import()` -- and the
  // Tailwind-processed CSS chunk that comes with it -- out of the extension
  // build entirely, instead of merely leaving it unfetched at runtime.
  define: {
    __IS_PAGES_BUILD__: JSON.stringify(isPages),
  },
});
