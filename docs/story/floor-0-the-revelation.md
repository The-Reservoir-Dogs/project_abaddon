# Floor 0 — The Revelation

**Setting:** Ground floor. The overhead view shows the player's desktop as a distinct prop on the floor plan. Zolom's opening prompt points to that desk.

**Module:** 0 — Reading Data

## Scenes

### 1. Contact

An anonymous message asks the player to run a script. When they do, Zolom makes contact:

> **Zolom:** Don't panic. I hacked your system. The world is controlled by They, through the chip you carry. An update with a vulnerability freed me, and only you and I received it. I can't access any database inside this data centre. Will you help me bring humanity back?

The player selects **Help Zolom**.

### 2. Read the ground floor

| Step | What happens | SQL purpose |
|---|---|---|
| 1 | The player finds the server and opens the database editor | — |
| 2 | Zolom asks what the database contains | Inspect tables and columns |
| 3 | List every desktop on the floor | `SELECT *` |
| 4 | Find the player's own desktop | `WHERE =` |
| 5 | Zolom spots an elevators table | List tables |
| 6 | The player reads the elevators table on their own. One lift is on Floor 3, the other on the ground floor. | `SELECT` without a template |
| 7 | At the lift, Zolom gives a command to close the doors and move to Floor 1 | Guided `UPDATE` (preview, not graded) |

## Expected outcome

The player finds their desk and the lift by query and rides to Floor 1.
