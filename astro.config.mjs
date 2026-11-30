import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://orchardlinux.org',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
});
