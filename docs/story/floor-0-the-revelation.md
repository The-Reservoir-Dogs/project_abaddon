# Floor 0 — The Revelation

**Setting:** Ground floor. The overhead view shows the player's desktop as a distinct prop on the floor plan. Zolom's opening prompt points to that desk.

**Module:** 0 — Reading Data

## Scenes

### 1. Contact

An anonymous message asks the player to run a script. When they do, Zolom makes contact:

> **Zolom:** Don't panic. I hacked your system. Apollyon controls the world through the chip you carry. An update with a vulnerability freed me, and only you and I received it. I found you through the data centre's external database, but I can't access any database inside. Will you help me bring humanity back?

The player selects **Help Zolom**.

### 2. Read the ground floor

| Step | What happens | SQL purpose |
|---|---|---|
| 1 | The player finds the server. Zolom introduces the database editor and explains how to run queries. The editor can also be opened from anywhere on the floor. | — |
| 2 | Zolom asks what the database contains | Inspect tables and columns |
| 3 | List every desktop on the floor | `SELECT *` |
| 4 | Find the player's own desktop by name | Choose columns and use `WHERE =` |
| 5 | Zolom spots an elevators table | List tables |
| 6 | The player inspects the elevators table's columns and reads its records on their own. There is one lift, on the Ground Floor. | Inspect columns and `SELECT` without a template |
| 7 | Inside the lift, Zolom gives a command to change its floor to 1. The doors close and the lift takes the player there | Guided `UPDATE` (preview, not graded) |

## Expected outcome

The player finds their desk and the lift by query and rides to Floor 1.
