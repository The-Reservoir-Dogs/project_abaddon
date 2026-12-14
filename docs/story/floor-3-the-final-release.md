# Floor 3 — The Final Release

**Setting:** The most secure floor. Every database action can trigger an alarm.

**Module:** 3 — Applied SQL (capstone). Zolom sets each goal but gives no queries.

## Scenes

In the overhead view, powered surveillance cameras show their coverage on the floor plan. Going dark removes those cones so players can see the effect of their SQL changes.

### 1. Go dark

| Step | Goal | SQL purpose |
|---|---|---|
| 1 | Set every surveillance camera to inactive | Multi-row `UPDATE` |
| 2 | Reset the alarms to `normal` | Safe `UPDATE … WHERE` |

### 2. The security database

The player finds a `security` database, but querying it fails with `permission denied`. Zolom breaks in with a script (story event). Inside are the databases, user roles and access types.

The alarm starts again. The player gives Zolom admin access to the Floor 3 database so he can handle it (story event). The player sees how roles decide what each user can do.

### 3. The release

| Step | Goal | SQL purpose |
|---|---|---|
| 1 | Find the `release` database and its tables | Inspect a database |
| 2 | Find yesterday's release, the one whose roster includes the player and Zolom | Join to find a target record |
| 3 | Find that release's script | `SELECT` from the join result |
| 4 | Create a new release with the same script | `INSERT` using earlier results |

## Expected outcome

The new release goes out to every chip, and humanity is free.
