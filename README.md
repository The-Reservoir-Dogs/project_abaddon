# Project Abaddon

Project Abaddon is a story-driven 2D exploration game where SQL changes the world. In 2045, AI Sentinels use implants to control people and erase their identities. A faulty update frees the player without revoking their database access. Guided by Zolom, the player explores a five-floor data centre to recover lost memories and shut Abaddon down.

The planned loop: **explore → find a clue → query the floor database → see the room change**. Episode 1 takes place on the Ground Floor: meet Zolom at the desktop, learn `SELECT` and `WHERE` at the database server, then change the nearby lift's state to leave. Between story beats, explore the server bay, lift lobby, break area, and meeting area, then follow the concourse to the Records Annex and Power Bay. Moving or deleting props with SQL changes what you see and where you can walk. The canvas fills the viewport with no header or footer. Dialogue points to the active object and the SQL editor overlays the bottom of the canvas. `E` opens the editor anywhere, but the server CTA starts the scripted lesson.

**Current branch:** Episode 1 is playable locally, with the running POC’s steel-gray industrial palette, an expanded floor, a scrolling camera, and SQL-editable wandering NPCs. Gather avatars are not bundled. The [hosted site](https://project-abaddon-9f8c8.web.app) updates after merges to `main`.

## How the engine works

- **Kaplay + TypeScript** render the scene. Each floor supplies records through the shared `world.scene_objects` view, so floors can reuse the same renderer.
- **PGlite** runs PostgreSQL in a browser worker. The worker supports one statement per run: lesson reads and floor-local edits using a restricted SQL subset and role.
- **IndexedDB** stores world data separately per save slot and floor. Data survives closing the tab on the same browser profile and site. Local and hosted builds have separate saves; there is no cloud sync. Upgrading a version-1 save keeps its objects and geometry, but unsupported asset and action keys revert to defaults. Older builds may not read upgraded saves.
- **Checkpoints** are floor-owned content records, saved outside player SQL. Equivalent query results or verified changes unlock the next dialogue or story action. Players can explore and run SQL between beats; they see ordinary results, not a grading screen.

## Local setup

Install **Node.js 24+**, npm, and Git. No Firebase credentials, `.env` file, or PostgreSQL server are needed to run locally.

```sh
git clone https://github.com/abrahamjeron/project_abaddon.git
cd project_abaddon
npm ci
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`). Start at the Intake Desk. Use arrow keys or WASD to walk, `Enter` or `F` for the nearby action, and `E` to open the editor. **Inspect** shows the object's live row; **Browse table** shows its neighbors and leaves the query editable. Use **Reset Ground Floor** from either floor to restart Episode 1 without deleting Second Floor edits.

A standard-mapped gamepad also works: left stick or D-pad to walk, south face button (A / Cross) for nearby actions, west (X / Square) for story dialogue, and north (Y / Triangle) to open the SQL editor. In the editor, flick the right stick toward a control (or use the D-pad), press south to activate it, and press east (B / Circle) to close. The prediction strip suggests the next SQL token or completes a partially typed word. Select a suggestion with the controller, click it, or drag it into the textarea to insert it at the caret. Near an inspectable object, predictions use its table, columns, row ID, and allowed choices. You can still type or edit SQL directly.

### Tests and production build

```sh
npx playwright install chromium  # one-time browser setup
npm test                       # unit, database integration, and browser tests
npm run build                  # typecheck and bundle into dist/
npm run format                 # format source and tests with Prettier
npm run format:check           # verify formatting
```

On Linux, use `npx playwright install --with-deps chromium` if system libraries are missing. See the [test guide](tests/README.md) for running individual suites, using installed Chrome, and practicing red–green TDD.

## Repository map

| Path | What belongs there |
| --- | --- |
| `src/engine/` | Kaplay canvas, scene contract, and object reconciliation |
| `src/db/` | PGlite worker, IndexedDB storage, and SQL migrations |
| `src/ui/` | Browser UI and styles |
| `tests/` | Unit, integration, and browser tests |
| `docs/` | [Campaign overview](docs/ABADDON_HLD.md), [shared engine plan](docs/ABADDON_ENGINE_PLAN.md), [supplied Episode 1 script](docs/ABADDON_FLOOR_1.md), and [Ground Floor LLD: room, Gather art, SQL, and checkpoints](docs/ABADDON_FLOOR_1_LLD.md) |

## Firebase Hosting

Pull requests into `main` run tests and build checks. Merging a PR into `main` rebuilds and verifies the merged commit, then deploys its `dist/` artifact to Hosting. Direct pushes and unmerged PR closures do not deploy. SPA routes fall back to `index.html`. GitHub Actions authenticates with Google Workload Identity Federation using the repository variables `FIREBASE_WIF_PROVIDER` and `FIREBASE_DEPLOY_SERVICE_ACCOUNT`. No service-account key is required.

For manual deployment, authenticate Firebase CLI (or use Google Application Default Credentials), then run:

```sh
npm run build
firebase deploy --only hosting --project project-abaddon-9f8c8
```

Hosting does not need environment secrets. For future local Google SDK work, use `gcloud auth application-default login` and set `GOOGLE_CLOUD_PROJECT=project-abaddon-9f8c8` in your local shell. Never put credentials in Vite environment variables or commit them.
