# Project Abaddon

Project Abaddon is a story-driven 2D exploration game where SQL changes the world. In 2045, AI Sentinels use implants to control people and erase their identities. A faulty update frees the player without revoking their database access. Guided by Zolom, the player explores a five-floor data centre to recover lost memories and shut Abaddon down.

The planned loop: **explore → find a clue → query the floor database → see the room change**. Lessons progress from `SELECT` and `WHERE` to joins and `INSERT`, `UPDATE`, and `DELETE`. The editor opens with `E` anywhere on a floor; Zolom's dialogue appears by the object you're interacting with. `E`, dialogue, and the campaign are planned, not playable yet.

**Current status:** The [live build](https://project-abaddon-9f8c8.web.app) boots a blank canvas and loads a scene snapshot. No campaign floors, player SQL editor, or mission checkpoints are implemented yet.

## How the engine works

- **Kaplay + TypeScript** render the scene. Each floor supplies records through the shared `world.scene_objects` view, so floors can reuse the same renderer.
- **PGlite** runs PostgreSQL in a browser worker. The current worker accepts snapshot requests only; it does not execute player-entered SQL.
- **IndexedDB** stores world data separately per save slot and floor. Data survives closing the tab on the same browser profile and site. Local and hosted builds have separate saves; there is no cloud sync.

## Local setup

Install **Node.js 24+**, npm, and Git. No Firebase credentials, `.env` file, or PostgreSQL server are needed to run locally.

```sh
git clone https://github.com/abrahamjeron/project_abaddon.git
cd project_abaddon
npm ci
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`). The scaffold is working when it shows **“Engine ready. No campaign floor loaded.”**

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
| `src/engine/` | Kaplay canvas, scene contract, and object reconciliation |
| `src/db/` | PGlite worker, IndexedDB storage, and SQL migrations |
| `src/ui/` | Browser UI and styles |
| `tests/` | Unit, integration, and browser tests |
| `docs/` | [Campaign overview](docs/ABADDON_HLD.md), [engine plan](docs/ABADDON_ENGINE_PLAN.md), [Floor 1 script](docs/ABADDON_FLOOR_1.md), and [Floor 1 technical design](docs/ABADDON_FLOOR_1_LLD.md) |

## Firebase Hosting

Pull requests into `main` run tests and build checks. Merging a PR into `main` rebuilds and verifies the merged commit, then deploys its `dist/` artifact to Hosting. Direct pushes and unmerged PR closures do not deploy. SPA routes fall back to `index.html`. GitHub Actions authenticates with Google Workload Identity Federation using the repository variables `FIREBASE_WIF_PROVIDER` and `FIREBASE_DEPLOY_SERVICE_ACCOUNT`. No service-account key is required.

For manual deployment, authenticate Firebase CLI (or use Google Application Default Credentials), then run:

```sh
npm run build
firebase deploy --only hosting --project project-abaddon-9f8c8
```

Hosting does not need environment secrets. For future local Google SDK work, use `gcloud auth application-default login` and set `GOOGLE_CLOUD_PROJECT=project-abaddon-9f8c8` in your local shell. Never put credentials in Vite environment variables or commit them.
