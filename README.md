# Project Abaddon

Project Abaddon is a story-driven semi-2D exploration game where SQL changes the world. The design takes inspiration from Among Us: players explore rooms on a 2D plane from an overhead view, with Three.js rendering 3D assets for visual depth. In 2045, AI Sentinels use implants to control people and erase their identities. A faulty update frees the player without revoking their database access. Guided by Zolom, the player explores a five-floor data centre to recover lost memories and shut Abaddon down.

The loop: **explore → find a clue → query the floor database → see the room change**. Ground Floor is playable, with SQL lessons, wandering staff, and a working lift to the Second Floor arrival room. Later floors are planned. [Published build](https://the-reservoir-dogs.github.io/project_abaddon/).

The playable build still uses the previous third-person 3D view. See the [engine skill](.agents/skills/abaddon-engine/SKILL.md) for the semi-2D target.

## How the current build works

- **Three.js + TypeScript** render the scene using `WebGLRenderer`. Each floor supplies records through the shared `world.scene_objects` view, so floors can reuse the same renderer.
- **PGlite** runs PostgreSQL in a browser worker. The SQL editor reads and edits the current floor's gameplay tables; committed changes update the live scene.
- **IndexedDB** stores world data separately per save slot and floor. Data survives closing the tab on the same browser profile and site. Local and hosted builds have separate saves; there is no cloud sync.

## Planned database split

1. **Floor databases** keep one player-queryable database per floor and save. Asset tables hold documented attributes; separate placement records hold position and size and reference asset rows.
2. **Private gameplay database** ships with the game and defines missions, milestones, dialogue, guidance, and what unlocks next. The player SQL editor cannot access it.
3. **Player save database** tracks where the player is and what they completed. Planned **Export Save** and **Import Save** actions use a versioned `.sql` file that restores progress and committed floor edits on another machine running a compatible game version.

See the [engine rules](.agents/skills/abaddon-engine/SKILL.md#database-boundaries) for ownership and import rules. This split and SQL save transfer are not implemented yet.

## Local setup

Install **Node.js 24+**, npm, and Git. Use a browser with WebGL 2 enabled. No credentials, `.env` file, or PostgreSQL server are needed to run locally.

```sh
git clone https://github.com/The-Reservoir-Dogs/project_abaddon.git
cd project_abaddon
npm ci
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`). These controls apply to the current build:

- **Mouse and keyboard:** Drag the world view or use Q/C to turn the chase camera. WASD or the arrow keys move relative to the view, Shift runs, E opens SQL, Escape opens the menu, and F or Enter advances dialogue or uses the nearby interaction.
- **Standard-mapped gamepad:** Left stick or D-pad moves relative to the view and right stick turns the camera. South inspects or confirms, west advances dialogue, north toggles SQL, east closes it, and Start opens the menu. In SQL, right stick or D-pad navigates controls.

### Tests and production build

```sh
npx playwright install chromium  # one-time browser setup
npm test                       # unit, database integration, and browser tests
npm run build                  # typecheck and bundle into dist/
```

On Linux, use `npx playwright install --with-deps chromium` if system libraries are missing. See the [test guide](tests/README.md) for running individual suites, using installed Chrome, and practicing red–green TDD.

## Repository map

| Path | What belongs there |
| --- | --- |
| `src/engine/` | Three.js canvas, scene contract, and object reconciliation |
| `src/db/` | PGlite worker, IndexedDB storage, and SQL migrations |
| `src/ui/` | Browser UI and styles |
| `tests/` | Unit, integration, and browser tests |
| `docs/` | [Asset specs](docs/assets/), [story drafts](docs/story/README.md), and [SQL curriculum](docs/curriculum/SQL_CURRICULUM.md) |
| `.agents/skills/` | [Engine and repo engineering rules](.agents/skills/abaddon-engine/SKILL.md) |

## GitHub Pages

In the repository, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. No deployment secrets are needed.

Pull requests into `main` run tests and build checks without deploying. Pushes to `main` (including PR merges) publish `dist/` to GitHub Pages only after checks pass. The workflow builds and tests under `/project_abaddon/`; local development still defaults to `/`.

Saves are tied to the browser origin. Saves from the previous hosting domain do not carry over to GitHub Pages.
