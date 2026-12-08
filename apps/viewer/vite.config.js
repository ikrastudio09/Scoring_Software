import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRAND, loaderPartners, partnerName, studioCredit } from '@cricket/shared';

const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// The loader's sponsor / organiser row, from packages/shared/src/sponsors.js. A partner whose logo
// is not set (or whose file is missing) gets a neutral text placeholder — never a stand-in logo.
function partnersHtml() {
  const list = loaderPartners();
  if (!list.length) return '';
  const items = list.map((p) => {
    const hasLogo = p.logo && fs.existsSync(path.join(publicDir, p.logo));
    if (p.logo && !hasLogo) console.warn(`[brand] ${p.id}: logo file public/${p.logo} not found — showing a placeholder`);
    const mark = hasLogo
      ? `<img src="/${esc(p.logo)}" alt="${esc(partnerName(p))}" />`
      : `<span class="boot-ph">${esc(partnerName(p))}</span>`;
    return `<div class="boot-partner"><div class="boot-plogo${hasLogo ? '' : ' is-ph'}">${mark}</div><span class="boot-pdesig">${esc(p.designation)}</span></div>`;
  }).join('');
  return `<div class="boot-partners">${items}</div><p class="boot-presents">Presents</p>`;
}

// Fills the %BRAND_*% placeholders of index.html (the launch loader, title, meta) from the
// central branding config.
const brandHtml = {
  name: 'brand-html',
  transformIndexHtml: (html) => html
    .replaceAll('%BRAND_NAME%', BRAND.name)
    .replaceAll('%BRAND_SEASON%', String(BRAND.season))
    .replaceAll('%BRAND_YEAR%', String(BRAND.year))
    .replaceAll('%BRAND_LOGO%', BRAND.logo)
    .replaceAll('%BRAND_LAUNCH_BG%', BRAND.launchBackground)
    .replaceAll('%BRAND_CREDIT%', studioCredit())
    .replace('<!--BRAND_PARTNERS-->', partnersHtml()),
};

const api = process.env.VITE_DEV_API || 'http://localhost:4000';

export default defineConfig({
  plugins: [react(), tailwindcss(), brandHtml],
  server: {
    port: 5173,
    proxy: {
      '/api': api,
      '/socket.io': { target: api, ws: true },
    },
  },
  build: { sourcemap: false, chunkSizeWarningLimit: 600 },
});
