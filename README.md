# Project Abaddon

Kaplay + TypeScript game scaffold. No campaign floor is loaded yet.

```sh
npm ci
npm run dev
```

Requires Node.js 24+. `npm run build` typechecks and bundles the app.

The app boots a blank canvas and reads the shared world projection through a PGlite worker. Floor databases persist in IndexedDB, keyed by save slot and floor. The worker only accepts a snapshot request; player SQL, mission checkpoints, and floor content come later.

- [Engine plan](docs/ABADDON_ENGINE_PLAN.md)
- [Floor 1 scaffold LLD](docs/ABADDON_FLOOR_1_LLD.md)
- [Test layout and red–green workflow](tests/README.md)

## Firebase Hosting

[Live site](https://project-abaddon-9f8c8.web.app). Pull requests into `main` run tests and build checks. Merging a PR into `main` rebuilds and verifies the merged commit, then deploys its `dist/` artifact to Hosting. Direct pushes and unmerged PR closures do not deploy. SPA routes fall back to `index.html`. GitHub Actions authenticates with Google Workload Identity Federation using the repository variables `FIREBASE_WIF_PROVIDER` and `FIREBASE_DEPLOY_SERVICE_ACCOUNT`. No service-account key is required.

For manual deployment, authenticate Firebase CLI (or use Google Application Default Credentials), then run:

```sh
npm run build
firebase deploy --only hosting --project project-abaddon-9f8c8
```

Hosting does not need environment secrets. For future local Google SDK work, use `gcloud auth application-default login` and set `GOOGLE_CLOUD_PROJECT=project-abaddon-9f8c8` in your local shell. Never put credentials in Vite environment variables or commit them.
