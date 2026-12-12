import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  plugins: [svelte()],
  server: {
    // Local dev: send API calls to `wrangler dev`.
    proxy: { '/api': 'http://localhost:8787' },
  },
});
