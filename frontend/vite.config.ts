import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'inject-og-site-url',
      transformIndexHtml(html) {
        const siteUrl = (process.env.VITE_SITE_URL ?? '').trim().replace(/\/+$/, '');
        const ogUrlTag = siteUrl
          ? `    <meta property="og:url" content="${siteUrl}/" />\n`
          : '';
        return html
          .replace(/%OG_URL_TAG%/g, ogUrlTag)
          .replace(/%SITE_URL%/g, siteUrl);
      },
    },
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-react',
              test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/,
              priority: 30,
            },
            {
              name: 'vendor-motion',
              test: /node_modules[\\/](motion|motion-dom|motion-utils|framer-motion)[\\/]/,
              priority: 25,
            },
            {
              name: 'vendor-markdown',
              test: /node_modules[\\/](react-markdown|remark-|rehype-|highlight\.js|lowlight|unified|micromark|mdast-|hast-|unist-|vfile|property-information|devlop|bail|trough)/,
              priority: 20,
            },
          ],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
});
