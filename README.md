# OKR & Strategy Execution Hub

OKR & Strategy Execution Hub is an enterprise showcase application for strategy and operations teams, built with Syncfusion UI components.

It connects strategic pillars, objectives, key results, projects, and owners, and shows whether each one is on pace. It is aimed at executives, strategy teams, and the owners of objectives and projects.

> This is a showcase application with sample data that runs entirely in the browser. It is not intended to be used as a production system without adding a backend, authentication, authorization, auditing, secrets management, and operational controls.

## What the showcase includes

- **Executive Overview:** a dashboard of movable panels with progress trends, status, results by pillar, and what needs attention
- **Objectives & Key Results:** a tree from pillar to objective to key result, with the projects and people behind each one
- **Initiatives:** the projects that move the key results, most urgent first
- **Execution Roadmap:** a Gantt chart of project stages that shows what slips and what it affects
- **Strategy Reviews:** quarterly narratives written in a rich text editor and published when ready
- **Sample strategy assistant:** a drawer that answers from the data in the app, using fixed rules with no external AI model
- **Responsive design:** light and dark themes, a collapsible icon sidebar, and the ability to reset to the demo data

## Syncfusion components used

Dashboard Layout, Charts, Data Grid, TreeGrid, Gantt Chart, Rich Text Editor, AI AssistView, Dialog, Sidebar, DropDownList, DatePicker, Tooltip, and Toast.

## Platforms

| Platform | Folder | Status |
| --- | --- | --- |
| React | [`react/`](react/) | Available |

### React technology

| Layer | Technology |
| --- | --- |
| UI | React 19, TypeScript 7, Vite 8, Tailwind CSS 4 |
| Components | Syncfusion Essential Studio for React 35.2.12 (Tailwind 3 light and dark themes) |
| Data | Local JSON sample data; changes are saved in the browser's local storage |
| Hosting | A dependency-free Node.js static server (`server.mjs`), or any static host |

## Repository structure

```text
showcase-okr-strategy-execution-hub/
└── react/
    ├── src/              # Pages, components, scoring rules, adapters, and styles
    ├── public/data/      # Sample objectives, key results, check-ins, and projects
    ├── tests/            # Unit tests (node --test)
    ├── scripts/          # Sample data generator and build helpers
    ├── server.mjs        # Static host for production builds
    └── .env.example      # Syncfusion license key variable
```

## Run locally (React)

### Prerequisites

- Node.js 24 or later
- A Syncfusion license key for Essential Studio 35.x, React platform (a [free trial or community license](https://www.syncfusion.com/sales/licensing) works)

### Steps

```bash
cd react
npm ci
cp .env.example .env
```

Set `VITE_SYNCFUSION_LICENSE_KEY` in `.env` to your license key, then start the development server:

```bash
npm run dev
```

Open `http://127.0.0.1:5178/okr-strategy-execution-hub/react/`.

Without a license key, the app still runs, but the Syncfusion components show a license banner. Never commit your `.env` file.

## Build and test

```bash
cd react
npm test
npm run build
```

`npm run build` type-checks the app and writes the production site to `dist/`, including Brotli and gzip copies of the large files. To serve the build locally:

```bash
PORT=8080 npm start
```

Open `http://localhost:8080/okr-strategy-execution-hub/react/`. A health check is available at `/healthz`.

`npm run fixture` rebuilds the sample data in `public/data/`.

## Deploy

The app is served under the base path `/okr-strategy-execution-hub/react/`.

- **Node.js host:** deploy `dist/`, `server.mjs`, and `package.json`, and start it with `node server.mjs`. The server reads `PORT`, serves the compressed copies when the browser accepts them, and falls back to `index.html` for app routes.
- **Static host:** serve `dist/` under the base path and rewrite unknown routes under that path to `index.html`.

To use another base path, change `base` in `vite.config.ts`, the icon address in `index.html`, and the path in `server.mjs`.

Syncfusion licensing is client-side, so a production build contains the license key it was built with. Build with the key that is licensed for the site you deploy.

## Notes and limitations

- All people, projects, and figures are sample data.
- The dates stay current. `public/data/strategy.json` is written for December 15, 2026, and when the app opens it moves every date forward by whole weeks, so "today" is the most recent Tuesday and the scores stay the same. The code is in `src/domain/roll.ts`. To use real dates, make `rollData` return the data unchanged.
- The quarters move with the dates. They are the sample company's own quarters, shown with their dates, and usually do not match calendar quarters.
- Changes are kept in the visitor's own browser, and **Reset to demo data** restores the original set. Saved changes hold the demo in the week they were made; the reset also moves it to the current week. Changes saved by a copy from before December 30, 2026 are cleared once. Set `VITE_APP_PROFILE=public` in `.env` to keep changes only until the browser tab closes.
- To connect your own backend, replace the adapters in `src/adapters/`. The interfaces they implement are in `src/application/`.
- The assistant is a sample. It does not call any external AI model or send data anywhere. To connect a real one, implement `AssistantProvider` and keep the model's key on your server, never in the browser.
- The limits for "at risk" and "late" are sample values in `src/domain/scoring.ts`.
- The page loads its font from Google Fonts. Syncfusion components can send component usage data (component names, versions, and a random machine ID) from development addresses. It includes none of the app's data.
- Tested in Chromium on macOS. Not yet tested in Safari, Firefox, or with a screen reader.

## Licensing

Syncfusion packages are governed by Syncfusion's licensing terms. Review the [Syncfusion licensing documentation](https://www.syncfusion.com/sales/licensing) before redistributing or deploying the application. Publishing this source repository does not grant a license to Syncfusion products.

## Intended audience

This showcase is useful for engineering leaders, architects, product teams, and developers evaluating how a strategy and project tracking application can be built with Syncfusion UI components.
