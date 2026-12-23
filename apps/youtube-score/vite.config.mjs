// YouTube / OBS broadcast score graphics. Independent of admin, viewer and LED.
//
// Deliberately NO package.json in this folder: the root workspaces glob ("apps/*") would pick it up
// as a new workspace, and `npm ci` at the root would then fail until package-lock.json is updated.
// Every dependency (react, react-dom, vite, @vitejs/plugin-react, @cricket/client,
// @cricket/shared) is already installed at the root and resolves from here. See README.md.
//
//   dev:   npx vite --config vite.config.mjs          (http://localhost:4175/youtube-score/)
//   build: npx vite build --config vite.config.mjs    (→ apps/youtube-score/dist)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const root = path.dirname(fileURLToPath(import.meta.url));
const api = process.env.VITE_DEV_API || 'http://localhost:4000';

export default defineConfig({
  root,
  envDir: root, // this app's own .env files only
  base: '/youtube-score/',
  plugins: [react()],
  server: {
    port: 4175,
    strictPort: true,
    proxy: { '/api': api, '/socket.io': { target: api, ws: true } },
  },
  preview: { port: 4175, strictPort: true, proxy: { '/api': api, '/socket.io': { target: api, ws: true } } },
  build: {
    outDir: path.join(root, 'dist'),
    emptyOutDir: true,
    sourcemap: false,
  },
});
