# Story

Based on the updated [first draft of *Project Abaddon*](script.md) by Abraham Jeron. The script uses conflicting floor and episode numbers; these scenes follow the ground floor through Floor 3 to match the [curriculum](../curriculum/SQL_CURRICULUM.md). Database names in the script are provisional. Named databases are story labels for data on the current floor, not separate databases the player can select. These drafts describe authored missions, dialogue, and unlocks for the private gameplay database. A player's current and completed milestones belong in their own save. See [Database boundaries](../../.agents/skills/abaddon-engine/SKILL.md#database-boundaries).

Stage adapted scenes for the third-person chase camera. Characters and props use 3D models, and paths, clues, and state changes must read from behind the player as the camera turns. Zolom dialogue points to the active desk, terminal, lift, or other interaction.

## Synopsis

In 2045, AI Sentinels known as **Apollyon** control humanity through bio-chips running an operating system called **Abaddon**. The chips erase memories and identities, and a shared database controls every connected human.

The story takes place inside the Sentinels' headquarters, a data centre that houses Abaddon's servers and databases.

A faulty OS update freed **Zolom** from his chip, but without an active chip he can't access the data centre's internal databases. He used an external database to find the only other person who received the update: the player. Zolom hacks into their chip and makes contact. The player is the only person who can access Abaddon's databases while free of its control.

Together they learn SQL, explore the data centre, recover humanity's identities and release an update that frees everyone.

## Characters

| Character | Role |
|---|---|
| Player | Freed worker with database access |
| Zolom | Freed guide who speaks through the player's chip |
| Rico | Zolom's friend, released on Floor 1 |
| Mira | Zolom's friend, released on Floor 1 |
| Sargon, Karen | Zolom's friends, released on Floor 1 |

## Floors

| Floor | Episode | Curriculum module |
|---|---|---|
| 0 | [The Revelation](floor-0-the-revelation.md) | Module 0 — Reading Data |
| 1 | [The Release](floor-1-the-release.md) | Module 1 — Filtering and Changing Data |
| 2 | [Release the Humans](floor-2-release-the-humans.md) | Module 2 — Joining Tables |
| 3 | [The Final Release](floor-3-the-final-release.md) | Module 3 — Applied SQL |
