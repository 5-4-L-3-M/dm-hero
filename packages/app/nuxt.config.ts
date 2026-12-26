import pkg from './package.json'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@nuxt/eslint', '@nuxt/test-utils', '@nuxtjs/i18n', '@pinia/nuxt', 'nuxt-spyglass', 'nuxt-freeform'],

  // Local development talks to the local player app (pnpm dev:staging)
  $development: {
    runtimeConfig: {
      public: {
        stagingUrl: 'http://localhost:3002',
      },
    },
  },
  devtools: { enabled: true },

  app: {
    head: {
      link: [
        { rel: 'icon', type: 'image/png', href: '/favicon.png' },
        // Added to a phone's home screen it opens like an app
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'apple-touch-icon', href: '/favicon.png' },
      ],
    },
  },

  css: [
    // MUST be first so the layer order is established before vuetify ships its layers
    '@/assets/css/layer-order.css',
    'vuetify/styles',
    '@mdi/font/css/materialdesignicons.css',
    '@/assets/md-editor-theme.css',
    '@/assets/css/animations.css',
    '@/assets/css/scrollbars.css',
    '@/assets/css/outlines.css',
    '@/assets/css/edit.css',
    '@/assets/css/spacing.css',
    '@/assets/css/container-grid.css',
    '@/assets/css/text-fit.css',
    '@/assets/css/tiles.css',
    '@/assets/css/dashboard.css',
    '@/assets/css/emily-theme.css',
    '@/assets/css/music-theme.css',
    '@/assets/css/nocturne-theme.css',
  ],

  runtimeConfig: {
    public: {
      appVersion: pkg.version,
      // Player app (packages/staging) players join on. Override with NUXT_PUBLIC_STAGING_URL
      stagingUrl: 'https://table.dm-hero.com',
    },
  },

  build: {
    transpile: ['vuetify'],
  },
  compatibilityDate: '2025-07-15',

  nitro: {
    storage: {
      pictures: {
        driver: 'fs',
        base: './uploads',
      },
    },
    // Mark better-sqlite3 as external to preserve native bindings
    rollupConfig: {
      external: ['better-sqlite3'],
    },
    hooks: {
      // Features behind one catch-all ([...path].ts sub-routers) are always fetched with an
      // explicit type. Left in the route types, every catch-all makes TypeScript's matching of
      // runtime-built URLs much deeper, until the checker gives up ("excessively deep").
      'types:extend'(types) {
        types.routes = Object.fromEntries(Object.entries(types.routes ?? {}).filter(([route]) => !route.includes('**')))
      },
    },
  },

  vite: {
    ssr: {
      noExternal: ['vuetify'],
    },
  },
  hooks: {
    'vite:extendConfig': extendViteConfig,
  },

  eslint: {
    config: {
      stylistic: {
        indent: 2,
        quotes: 'single',
        semi: false,
      },
    },
  },

  i18n: {
    locales: [
      { code: 'en', name: 'English', file: 'en.json' },
      { code: 'de', name: 'Deutsch', file: 'de.json' },
      { code: 'zh-CN', name: '简体中文', file: 'zh-CN.json' },
      { code: 'it', name: 'Italiano', file: 'it.json' },
      { code: 'fr', name: 'Français', file: 'fr.json' },
      { code: 'es', name: 'Español', file: 'es.json' },
    ],
    defaultLocale: 'de',
    langDir: 'locales',
    strategy: 'no_prefix',
    compilation: {
      strictMessage: false, // Allow HTML in i18n messages (for announcements)
    },
  },

  // Dev-only unified browser+server log capture for AI debugging. Module is a
  // no-op in production builds (it checks `nuxt.options.dev` internally).
  // Logs land in .data/spyglass/logs.ndjson (gitignored by default).
  spyglass: {
    enabled: true,
    logFile: '.data/spyglass/logs.ndjson',
  },
})

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extendViteConfig(config: any) {
  const plugin = config.plugins?.find((p: unknown) => isPlugin(p, 'nuxt:environments'))
  if (plugin) plugin.enforce = 'pre'
}

function isPlugin(plugin: unknown, name: string): plugin is { name: string, enforce?: string } {
  return !!(plugin && typeof plugin === 'object' && 'name' in plugin && plugin.name === name)
}
