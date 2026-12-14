# Floor 1 — The Release

**Setting:** Few desktops and many database servers, maintained by a handful of people.

**Module:** 1 — Filtering and Changing Data

## Scenes

### 1. Free Zolom's friends

| Step | What happens | SQL purpose |
|---|---|---|
| 1 | The player inspects the databases and finds `second_floor` and `backup` | Switch databases, list tables |
| 2 | `backup` has a `workers` table. Zolom recognises some of his friends. | `SELECT` |
| 3 | Zolom: "Let's not release everyone, or they'll find us. Only the C++ and CUDA experts." | Comparisons, `IN`, `OR` |
| 4 | The player checks which values `activation_status` can take | `DISTINCT` |
| 5 | The player deactivates the chips of Rico, Mira, Sargon and Karen | `UPDATE … WHERE` |

### 2. The alarm

Mira wakes up confused, and Zolom explains through her chip. The group heads for the lift, avoiding the bots' camera coverage shown on the 2D floor plan. Then an alarm sounds: changing chip status triggered it, and the bots start moving toward the lift.

> **Rico:** We need to cover our tracks in the workers table.

| Step | What happens | SQL purpose |
|---|---|---|
| 1 | Seed dummy workers so the missing four go unnoticed | `INSERT` |
| 2 | Reset the alarm to `normal` | `UPDATE … WHERE` |
| 3 | Remove the dummy rows that are no longer needed | `DELETE … WHERE` |

A timer appears only if the player fails an attempt.

## Expected outcome

Rico, Mira, Sargon and Karen are free, the alarm is `normal` and no other worker row has changed. The group moves to Floor 2.
