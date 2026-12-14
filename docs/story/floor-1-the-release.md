# Floor 1 — The Release

**Setting:** Few desktops and many database servers, maintained by a handful of people.

**Module:** 1 — Filtering and Changing Data

## Scenes

### 1. Free Zolom's friends

| Step | What happens | SQL purpose |
|---|---|---|
| 1 | The player inspects the floor's available data, including the areas labelled `second_floor` and `backup` | Inspect floor data and list tables; curriculum concept: switching databases |
| 2 | The `backup` records include a `workers` table. Zolom recognises some of his friends. | `SELECT` |
| 3 | Zolom: "Let's not release everyone, or they'll find us. Only the C++ and CUDA experts." | Comparisons, `IN`, `OR` |
| 4 | The player reads `activation_status`, then finds its unique values | `SELECT`, `DISTINCT` |
| 5 | The player deactivates the chips of Rico, Mira, Sargon and Karen | `UPDATE … WHERE` |

### 2. The alarm

Mira wakes up confused. Zolom contacts her through her chip and promises to explain later. The group heads for the lift, avoiding the bots' camera coverage shown on the 2D floor plan. Then an alarm sounds: changing chip status triggered it, and the bots start moving toward the lift.

> **Rico:** Changing the records triggered the alarm. We need dummy workers to cover our tracks, not just a change to the alarm table.

| Step | What happens | SQL purpose |
|---|---|---|
| 1 | Seed dummy workers so the missing four go unnoticed | `INSERT` |
| 2 | Reset the alarm to `normal` | `UPDATE … WHERE` |
| 3 | Delete the past alarm logs | `DELETE … WHERE` |

Rico asks the player to finish within one minute before the alarm alerts all the bots. The timer starts when the player agrees to help.

## Expected outcome

Rico, Mira, Sargon and Karen are free, dummy workers cover their release, the alarm is `normal`, and its past logs are removed. Other existing worker rows remain unchanged. The group moves to Floor 2.
