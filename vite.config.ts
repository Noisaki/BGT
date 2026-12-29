import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

function listRootImageFiles(): string[] {
  try {
    const dir = path.resolve(__dirname, 'images');
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir).filter((name) => !name.startsWith('.'));
  } catch {
    return [];
  }
}

export default defineConfig(() => {
  const availableImages = listRootImageFiles();
  return {
    base: './',
    define: {
      __BGT_AVAILABLE_IMAGES__: JSON.stringify(availableImages),
    },
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets and root images/ into dist/ so relative asset URLs
      // (including existing GitHub Pages images/ files) resolve in production builds.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          const rootImages = path.resolve(__dirname, 'images');
          const distImages = path.resolve(distDir, 'images');
          if (fs.existsSync(distDir) && fs.existsSync(rootImages)) {
            fs.cpSync(rootImages, distImages, {recursive: true, force: true});
          }
          const rootUpdatesJson = path.resolve(__dirname, 'updates.json');
          const distUpdatesJson = path.resolve(distDir, 'updates.json');
          if (fs.existsSync(distDir) && fs.existsSync(rootUpdatesJson)) {
            fs.copyFileSync(rootUpdatesJson, distUpdatesJson);
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
