// GitHub Pages serves the site under /secret_santa/, so assets need that base path.
import { defineConfig } from 'vite';

export default defineConfig({
  base: '/secret_santa/',
});
