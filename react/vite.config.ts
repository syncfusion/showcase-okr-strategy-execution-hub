import { readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import startupPreload from './vite/startup-preload.mjs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
// The app's public base path. The host (server.mjs here) strips it before finding a file.
const base = '/okr-strategy-execution-hub/react/';

export default defineConfig({
  base,
  plugins: [tailwindcss(), startupPreload({
    base, defaultRoute: 'overview',
    routes: {
      overview: '/src/pages/overview/OverviewPage.tsx', objectives: '/src/pages/objectives/ObjectivesPage.tsx', initiatives: '/src/pages/initiatives/InitiativesPage.tsx',
      roadmap: ['/src/pages/roadmap/RoadmapPage.tsx', '/src/components/RoadmapGantt.tsx'], reviews: ['/src/pages/reviews/ReviewsPage.tsx', '/src/components/ReviewEditor.tsx'],
    },
    themes: { light: /tailwind3-(?!dark)[^/]*\.css$/, dark: /tailwind3-dark-[^/]*\.css$/ },
  })],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  server: { port: 5178, strictPort: true },
  build: {
    chunkSizeWarningLimit: 2000,
    rolldownOptions: { output: { codeSplitting: { groups: [
      { name: 'react', test: /node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//, priority: 30 },
      { name: 'sf-foundation', test: /@syncfusion\/ej2-(base|react-base|data|buttons|popups|inputs|navigations|dropdowns|lists|splitbuttons|notifications|calendars|react-splitbuttons|react-calendars|react-buttons|react-popups|react-inputs|react-navigations|react-dropdowns|react-notifications)\/.*\.js$/, priority: 20 },
    ] } } },
  },
});
