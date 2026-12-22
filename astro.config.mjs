// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import pwa from './src/pwa/integration.mjs';

// GitHub Pages: https://eleutherius.github.io/vn/
export default defineConfig({
  site: 'https://eleutherius.github.io',
  base: '/vn',
  devToolbar: { enabled: false },
  integrations: [
    // Карта сайту для пошуковиків: dist/sitemap-index.xml → https://eleutherius.github.io/vn/sitemap-index.xml
    // filter: без нього в карту потрапляють і /vn, і /vn/ — Google вважатиме це дублем
    sitemap({ filter: (page) => page.endsWith('/') }),
    // Офлайн-режим: після білду генерує dist/sw.js (див. src/pwa/)
    pwa(),
  ],
});
