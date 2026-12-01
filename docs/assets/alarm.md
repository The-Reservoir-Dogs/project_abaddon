# Alarm

## What it is

An alarm warns people when something goes wrong. In a real data centre, alarms watch for heat, smoke, power failures, forced doors and people in places they should not be. When an alarm goes off, lights flash, sirens sound and the security team gets a message straight away.

In Abaddon, alarms are the Sentinels' nervous system. Cameras are their eyes, but alarms are how they feel pain. Every alarm that goes off tells the Sentinels exactly where something is wrong.

The alarm is the main source of danger in the game. Every other asset can set one off. A careless `UPDATE`, a camera switched off, a fan slowed too far: any of these can wake the building.

## Where it appears

| Floor | Use |
|---|---|
| Floor 1 | The player reads the alarm list and learns what each one watches. |
| Floor 2 | The player looks through past alarms to find clues. |
| Floor 3 | The player silences one alarm so a guard bot does not come. |
| Floor 4 | Many alarms are linked to cameras, doors and cooling. Every change is risky. |
| Floor 5 | The final alarm. The player sets it off on purpose. |

## Main attributes

### 1. Power state (on / off)

Shows whether the alarm is watching at all.

| Value | Meaning | What the player sees |
|---|---|---|
| `on` | The alarm is armed and watching. | Small green light on the alarm panel. |
| `off` | The alarm is disabled. It cannot go off. | Panel is dark. |

**Why it matters:** An alarm that is off cannot warn the Sentinels. But Abaddon checks its alarms. If too many are off, it starts to get suspicious.

### 2. Status (normal / triggered)

Shows whether the alarm is currently going off.

| Value | Meaning | What the player sees |
|---|---|---|
| `normal` | All is quiet. | Nothing unusual. Soft background hum. |
| `triggered` | The alarm is going off. | Red lights flash, the siren sounds, and Zolom's voice gets tense. |

**Why it matters:** A triggered alarm is a timer. Something will come to check it soon. The player has to fix the cause or get out of the area.

## How the two attributes work together

| Power state | Status | Meaning | Allowed? |
|---|---|---|---|
| `on` | `normal` | Watching, all quiet | Yes |
| `on` | `triggered` | Going off right now | Yes |
| `off` | `normal` | Disabled and silent | Yes |
| `off` | `triggered` | Disabled but going off | No. A disabled alarm cannot go off. |

The database rejects the last combination. To stop a triggered alarm, the player cannot just switch it off. They must set it back to `normal` first. This rule makes silencing alarms a small puzzle, not a single click.

## Extra attributes

These two are strongly linked to power and status.

### Severity

How serious the alarm is.

| Value | Meaning | What happens when it goes off |
|---|---|---|
| `low` | Small problem, for example a door held open | A note appears on the Operations wall screen. Nobody comes. |
| `medium` | Real problem, for example a camera gone dark | A guard bot walks over to check. |
| `high` | Serious problem, for example the Core overheating | The floor locks down. Doors close, lifts stop. |
| `critical` | Attack on Abaddon itself | Every Sentinel on the building is sent to the area. |

**Why it matters:** Severity tells the player how big the risk is. Before making a change, the player can check which alarms are linked to that device and how severe they are.

### Last triggered at

The date and time the alarm last went off. It is empty (`NULL`) if the alarm has never gone off.

**Why it matters:** This field is a history book. Old alarm times tell stories: when someone forced a door, when the cooling failed, when a person disappeared. It is also the perfect place to teach `IS NULL`, `ORDER BY` and comparing dates.

## Sub-attributes

| Attribute | Meaning | Example |
|---|---|---|
| `alarm_id` | Unique name | `alm-core-heat` |
| `label` | Name shown on the panel | `Core Overheat` |
| `alarm_id` is also a `device_id` | The alarm panel itself is a device. It needs power. | `alm-hall-cam` |
| `watches_device_id` | The exact device it watches | `cam-hall-03` |

## Rules the database protects

- A disabled alarm cannot be triggered.
- Severity must be `low`, `medium`, `high` or `critical`.
- `critical` alarms cannot be switched off by the player. They can only be set back to `normal`.

## Example table

```sql
CREATE TABLE world.alarms (
    alarm_id          text PRIMARY KEY REFERENCES world.devices (device_id) ON DELETE CASCADE,
    label             text NOT NULL,
    watches_device_id text NOT NULL REFERENCES world.devices (device_id),
    power_state       text NOT NULL DEFAULT 'on' CHECK (power_state IN ('on', 'off')),
    status            text NOT NULL DEFAULT 'normal' CHECK (status IN ('normal', 'triggered')),
    severity          text NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    last_triggered_at timestamptz,
    CHECK (power_state = 'on' OR status = 'normal'),
    CHECK (severity <> 'critical' OR power_state = 'on')
);
```

The alarm does not store its zone or the type of device it watches. Both come from joining `watches_device_id` with `world.devices`. Stored once, never out of date.

There is a twist: the alarm panel is a device too, so it has a sector and needs power. Cutting power to the alarm's own sector silences it, but a silent alarm in a building that is otherwise powered looks very suspicious.

## Example queries

See every alarm going off right now, and where:

```sql
SELECT a.label, s.name AS sector, a.severity
FROM world.alarms a
JOIN world.devices d ON d.device_id = a.watches_device_id
JOIN world.sectors s ON s.sector_id = d.sector_id
WHERE a.status = 'triggered';
```

Find alarms that have never gone off:

```sql
SELECT label
FROM world.alarms
WHERE last_triggered_at IS NULL;
```

Check which alarms watch a camera before touching it:

```sql
SELECT label, severity, power_state
FROM world.alarms
WHERE watches_device_id = 'cam-hall-03';
```

Calm a triggered alarm, then switch it off:

```sql
UPDATE world.alarms
SET status = 'normal'
WHERE alarm_id = 'alm-hall-cam';

UPDATE world.alarms
SET power_state = 'off'
WHERE alarm_id = 'alm-hall-cam';
```

## Stories

### Story 1: The Quiet Building (Floor 1)

The player finds the alarm panel next to the lift. Every light on it is green.

**Zolom:** "Every green light is a tripwire. You touch the wrong thing, one of those turns red, and Abaddon looks straight at you. Before we change anything, we read this list. Every time."

The player reads the alarm table and sees what each alarm watches. This becomes a habit for the whole game: check the alarms first, then act.

### Story 2: The Night Nobody Talks About (Floor 2)

In the archives, the player is searching for a missing person's backup. Zolom remembers only one thing: "She disappeared the night the archive door alarm went off."

The player sorts the archive alarms by `last_triggered_at` and finds one door alarm from three years ago, late at night. They compare that time with the backup records and find a backup made five minutes later.

**Zolom:** "They wiped her the same night. The alarm wasn't a break-in. It was her trying to get out."

This turns `ORDER BY` and date filtering into detective work. The alarm history is not just data: it is the only record of what happened.

### Story 3: The Alarm That Never Rang (Floor 2)

Zolom points out something strange.

**Zolom:** "Every alarm in this building has gone off at least once. Tests, accidents, mistakes. Find me one that never has."

The player runs `WHERE last_triggered_at IS NULL` and finds a single alarm: `alm-sublevel-door`. It guards a door that is not on any map.

**Zolom:** "Nobody's ever opened it. Or nobody's ever been allowed to log it."

This is a hook: the hidden door becomes a secret area the player can return to later.

### Story 4: The Guard Who Hears Everything (Floor 3)

A camera on the Operations floor has a `medium` alarm linked to it. If the camera goes dark, a guard bot will come.

The player has learned from the camera story that turning the camera is quieter. But this time, the camera's angle is locked. The only way past is to switch it off.

**Zolom:** "So we deal with the alarm first. Calm it, then switch it off. Then the camera. In that order. Get it wrong and that bot will be here in ten seconds."

The player switches off the alarm, then the camera. The screen shows static, but no alarm goes off, and the guard bot stays at its post.

This teaches order: changes are a plan, not a single step.

### Story 5: The False Alarm (Floor 4)

The rescued people are hiding behind a locked door. A guard bot stands between them and the Hideout.

**Zolom:** "We can't sneak past that bot. So we give it somewhere else to be."

The player finds a `medium` alarm on the far side of the floor and sets it to `triggered` on purpose. The siren sounds in the distance. The guard bot turns and walks away to check it. The rescued people slip past.

**Zolom:** "Now calm it down before it gets upgraded to high. False alarms get boring fast. Real ones don't."

This flips the alarm from a danger into a tool. The player learns `UPDATE` can be used to cause events, not just stop them.

### Story 6: Ring Every Bell (Floor 5)

At the end of the game, Abaddon is shut down. But the people in the building are still under control until their chips reset.

**Zolom:** "Every chip in this building listens for one signal: the evacuation alarm. When it rings, they're built to stop work and walk outside. Abaddon used it to move people around. We'll use it to let them go."

The player sets the `critical` evacuation alarm to `triggered`. Every siren in the building sounds at once. Across all five floors, people stop, look around, and walk to the exits, free.

This is the final scene of the game. An alarm that was the player's biggest danger becomes the thing that saves everyone.

### Story link: cooling and alarms

In "The Heat Wave" (see the cooling system file), the player slows the Core's fans. But the Core has a `high` overheat alarm. If it triggers, the floor locks down before the Core doors open.

**Zolom:** "We need the Core to get hot, but we can't let its alarm notice. The alarm only checks the temperature every few minutes. Calm it, slow the fans, and be gone before it checks again."

The player switches off the overheat alarm, slows the fans and waits. The Core switches to maintenance mode with no alarm, and the doors open.

But if the player slows Loop B (the shelter's cooling) by mistake, the shelter's `medium` heat alarm goes off. A guard bot heads toward the hidden people, and the player has to fix the cooling fast.

### Lesson: why WHERE matters

If the player runs an `UPDATE` without `WHERE`, every alarm on the floor changes at once. Setting all of them to `triggered` makes every siren scream and locks the floor down. Switching all of them off makes Abaddon notice the silence. The player can reset the floor and try again.

## Fun ideas to make it feel like a game

- **Threat level.** The game shows a meter at the top of the screen: Calm, Watchful, Alert, Lockdown. Triggered alarms raise it based on their severity. It slowly drops again while everything is quiet.
- **Siren colours.** Low alarms flash yellow, medium orange, high red, critical white. The player can see how serious a problem is from far away.
- **Alarm decoys.** Triggering an alarm on purpose sends guard bots to that sector. Players can plan routes around them.
- **Zolom's warning.** Before a risky write, Zolom asks: "Did you check the alarms?" Players who skip it once usually remember the second time.
- **Clean run achievement.** Finish a floor without triggering a single alarm.
- **Loud run achievement.** Trigger every alarm on a floor and still escape.

## Links to other assets

- **Surveillance camera:** cameras have alarms that go off when they go dark.
- **Power Distribution Unit:** cutting a PDU can set off every alarm on devices it powers.
- **Cooling system:** overheat alarms watch each sector's servers and cooling units.
- **Patrol bot:** responds to `medium` alarms and higher.
- **Security door:** forced or held doors trigger alarms.

## Not decided yet

- How long before a guard bot responds to a triggered alarm?
- Does the threat level stay after the player leaves a floor?
- Should Abaddon re-arm alarms that were switched off after some time?
