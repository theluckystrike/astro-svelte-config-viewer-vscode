import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'http://docs.example.com',
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  integrations: [react(), mdx(), sitemap()],
  security: {
    checkOrigin: false,
  },
  server: {
    host: '0.0.0.0',
    port: 4321,
  },
  vite: {
    build: {
      sourcemap: true,
    },
  },
});
