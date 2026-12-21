# CFB AD Simulator

A web-based **College Football Athletic Director Simulator** built with React, TypeScript, and Vite.

Instead of calling plays on the sideline, you run the front office: budgets, coaching hires and buyouts, NIL & revenue sharing, booster politics, facilities, scheduling, conference realignment, and compliance.

## Status

**v0.1.0 — Foundation Scaffold**
- Core domain types (`src/types/game.ts`)
- Modular week/season progression engine (`src/engine/state.ts`)
- Automatic `localStorage` persistence (`src/engine/storage.ts`)
- Starter program dataset (`src/data/schools.ts`)
- Front-office UI shell with navigation across all AD offices
- GitHub Pages deployment workflow (`.github/workflows/deploy.yml`)

## Local Development

```bash
npm install
npm run dev
```

Build and typecheck:

```bash
npm run typecheck
npm run build
```

## Project Structure

```
src/
├── components/   # Sidebar, TopBar, DashboardView, PlaceholderView
├── data/         # Starter schools & future JSON/TS datasets
├── engine/       # Pure game-state transitions & save/load helpers
├── types/        # Core TypeScript domain models
├── App.tsx       # Main shell & view routing
├── index.css     # Theme tokens & layout styles
└── main.tsx      # Entry point
```

## Planned Areas to Expand

- School selection & custom career creation
- Interactive Inbox with branching AD decisions
- Full Budget, Revenue Sharing & NIL Collective mechanics
- Coaching Carousel, contracts, and buyouts
- Stadium & Facility capital projects
- Non-conference Scheduling & Season simulation
- Conference Realignment & TV deals
- Booster profiles, Media PR & Compliance investigations
