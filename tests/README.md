# Tests

| Directory      | Use for                                             | Command                    |
| -------------- | --------------------------------------------------- | -------------------------- |
| `unit/`        | Pure engine and mission rules                       | `npm run test:unit`        |
| `integration/` | Real database, migration, and persistence contracts | `npm run test:integration` |
| `e2e/`         | Critical browser flows, including worker startup    | `npm run test:e2e`         |

Run everything with `npm test`. Install the browser once with `npx playwright install chromium`. If using installed Chrome instead, set `PLAYWRIGHT_CHANNEL=chrome`. To smoke-test the production bundle, run `npm run build` then `PREVIEW=1 npm run test:e2e`; integration tests use the dev server to import source modules directly. On pull requests, CI runs unit and integration tests, then `e2e/` once against the production bundle, so browser tests that import from `/src` belong in `integration/`.

For the semi-2D migration, cover floor-plane movement, collision, and interaction range at the lowest layer that owns each rule. Keep database tests for saved coordinates and committed scene records. Use browser tests for critical presentation flows: movement without camera rotation, SQL changes visible in the room, and the objective showing recovery when its target is removed. These are migration checks, not claims about tests already present.

Write one focused test first. Confirm red for the intended reason, implement the minimum, confirm green, then refactor. Pick the lowest layer that proves the behavior; don't retest framework behavior or duplicate assertions across suites. Name tests by the contract they protect and keep fixtures beside their tests by default. When removing a feature, remove its obsolete tests, assertions, fixtures, and helpers in the same change.
