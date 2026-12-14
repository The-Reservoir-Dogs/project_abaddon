# Floor 3 — The Final Release

**Setting:** The most secure floor. Every database action can trigger an alarm.

**Module:** 3 — Applied SQL (capstone). Zolom sets each goal but gives no queries.

## Scenes

In the overhead view, powered surveillance cameras show their coverage on the floor plan. Going dark removes those cones so players can see the effect of their SQL changes.

### 1. Go dark

| Step | Goal | SQL purpose |
|---|---|---|
| 1 | Set every surveillance camera to inactive | Multi-row `UPDATE` |
| 2 | Reset the alarms to `normal` and remove alarm records | Safe `UPDATE … WHERE` and `DELETE … WHERE` |

### 2. The security database

The player finds a restricted `security` area, but attempting to inspect it returns `permission denied`. Zolom supplies a password-guessing script that opens it as a story event. Its records describe databases, user roles and access types. These are story labels and records within the current floor's database, not access to another database.

The alarm starts again. Zolom asks for super-admin access so he can handle security while the player investigates the release. Access is granted as a story event, not through player-executed `GRANT`; the player sees how roles decide what each user can do.

### 3. The release

| Step | Goal | SQL purpose |
|---|---|---|
| 1 | Find the floor's `release` records and their tables | Inspect tables |
| 2 | Find yesterday's release, the one whose roster includes the player and Zolom | Join to find a target record |
| 3 | Find that release's path and vulnerable script | `SELECT` from the join result |
| 4 | Create a new release with the same script | `INSERT` using earlier results |

## Expected outcome

The new release goes out to every chip, and humanity is free.
