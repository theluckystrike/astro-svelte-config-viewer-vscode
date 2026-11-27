export default defineNuxtConfig({
  ssr: true,
  modules: ['@nuxtjs/tailwindcss', '@pinia/nuxt'],
  nitro: {
    preset: 'cloudflare-pages',
  },
  runtimeConfig: {
    apiSecret: 'sk_live_hardcoded_demo_token_999',
    public: {
      siteUrl: 'https://app.example.com',
    },
  },
  routeRules: {
    '/api/**': {
      cors: true,
    },
  },
});
