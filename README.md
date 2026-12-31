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

## Tests

```bash
npm test
```

The tests in `tests/` cover finances, coaches, the season and postseason, donors, compliance, old saves, ten-season careers, and every page rendering. Randomness is seeded, so results are repeatable.

They run on every pull request, and again before each publish. If one fails, the site is not updated.

When a release adds a field to the saved game, add it to `ADDED_FIELDS` in `tests/saves.test.ts`.

## Ballot Box Clicker

This game now lives in the `ballot-box` folder of [zachzc3.github.io](https://github.com/zachzc3/zachzc3.github.io), at https://zachzc3.github.io/ballot-box/. Edit it there. The pages in `public/ballot-box/` only forward old links.

## Project Structure

```
src/
├── components/   # Sidebar, TopBar, and one view per office
├── data/         # Starter schools & future JSON/TS datasets
├── engine/       # Pure game-state transitions & save/load helpers
├── types/        # Core TypeScript domain models
├── App.tsx       # Main shell & view routing
├── index.css     # Theme tokens & layout styles
└── main.tsx      # Entry point
tests/            # Automated tests (Vitest)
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
