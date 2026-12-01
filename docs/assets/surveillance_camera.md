# Surveillance Camera

## What it is

A surveillance camera, or CCTV camera, watches an area and sends live video to a security room. In a real data centre, cameras cover every door, corridor and server row. Guards watch the screens, and every recording is saved in case something goes wrong.

In Abaddon, cameras are the eyes of the Sentinels. Every camera sends what it sees straight to Abaddon. If a camera sees the player somewhere they should not be, the Sentinels know.

The player cannot fight the Sentinels, but they can change what the Sentinels see.

## Where it appears

| Floor | Use |
|---|---|
| Floor 1 | Lobby cameras. The player reads their data but does not change it. |
| Floor 2 | Archive cameras. The player finds a broken camera to sneak past. |
| Floor 3 | Operations cameras, shown on the big wall screens. |
| Floor 4 | The player turns and switches off cameras to escape. |
| Floor 5 | Core cameras with backup power. The hardest to get past. |

## Main attributes

### 1. Power state (on / off)

Shows whether the camera is watching.

| Value | Meaning | What the player sees |
|---|---|---|
| `on` | The camera is recording and sending video. | Red light blinks. A faint cone of light shows what it sees. |
| `off` | The camera is blind. | Light is dark. No cone. The wall screen for this camera shows static. |

**Why it matters:** A camera that is off cannot see the player. But a camera that suddenly goes off looks suspicious, so the player has to choose when to do it.

### 2. Angle

The direction the camera faces, in degrees from `0` to `359`.

| Angle | Faces |
|---|---|
| `0` | North |
| `90` | East |
| `180` | South |
| `270` | West |

In the world, the camera's cone turns to face this direction.

**Why it matters:** Switching a camera off gets noticed. Turning it a little is quieter. The player can point a camera at a wall, and the Sentinels still see a working camera.

## Extra attributes

These two are strongly linked to power and angle.

### Field of view

How wide the camera sees, in degrees from `30` to `120`.

- A narrow view (`30`) sees far down one corridor but leaves the sides open.
- A wide view (`120`) covers a whole room but has blind spots behind it.

The cone in the world is exactly this wide. The player needs both angle and field of view to work out where the gaps are.

### Sweep

Some cameras do not stay still. They turn left and right on their own.

| Value | Meaning |
|---|---|
| `fixed` | The camera stays at its angle. |
| `sweep` | The camera slowly turns back and forth around its angle. |

**Why it matters:** A sweeping camera covers more ground but leaves a gap while it turns away. The player can time their walk, or set it to `fixed` facing the wrong way.

## Sub-attributes

| Attribute | Meaning | Example |
|---|---|---|
| `camera_id` | Unique name | `cam-lobby-01` |
| `label` | Name shown in the world | `Lobby East` |
| `camera_id` is also a `device_id` | Its row in `world.devices`. Gives it a sector and power. | `cam-lobby-01` |
| `watches_sector_id` | The sector it looks into | `sec-intake` |

## Rules the database protects

- A camera that is `off` cannot `sweep`. It must be `fixed`.
- Angle must be from `0` to `359`.
- Field of view must be from `30` to `120`.

## Example table

```sql
CREATE TABLE world.cameras (
    camera_id         text PRIMARY KEY REFERENCES world.devices (device_id) ON DELETE CASCADE,
    label             text NOT NULL,
    watches_sector_id text NOT NULL REFERENCES world.sectors (sector_id),
    power_state   text NOT NULL DEFAULT 'on' CHECK (power_state IN ('on', 'off')),
    angle         integer NOT NULL DEFAULT 0 CHECK (angle BETWEEN 0 AND 359),
    field_of_view integer NOT NULL DEFAULT 60 CHECK (field_of_view BETWEEN 30 AND 120),
    movement      text NOT NULL DEFAULT 'fixed' CHECK (movement IN ('fixed', 'sweep')),
    CHECK (power_state = 'on' OR movement = 'fixed')
);
```

A camera is plugged in in one sector but can look into another. A camera mounted in the Security Office can watch the Transit Corridor. To blind the corridor, the player must cut power where the camera **is**, not where it **looks**.

## Example queries

See every camera that watches the archives:

```sql
SELECT c.label, c.power_state, c.angle, c.movement
FROM world.cameras c
JOIN world.sectors s ON s.sector_id = c.watches_sector_id
WHERE s.name = 'Archive Stacks';
```

Find cameras that are really blind (switched off or no power):

```sql
SELECT c.label
FROM world.cameras c
JOIN world.device_power dp ON dp.device_id = c.camera_id
WHERE c.power_state = 'off' OR dp.has_power = false;
```

Find cameras that are already off:

```sql
SELECT label
FROM world.cameras
WHERE power_state = 'off';
```

Turn one camera to face the wall:

```sql
UPDATE world.cameras
SET angle = 270
WHERE camera_id = 'cam-archive-02';
```

Stop a camera from sweeping:

```sql
UPDATE world.cameras
SET movement = 'fixed', angle = 0
WHERE camera_id = 'cam-hall-03';
```

## Stories

### Story 1: Someone Is Watching (Floor 1)

The player has just woken up from the Sentinels' control. They walk toward the server terminal, and a red light blinks above them.

**Zolom:** "Stop. See the red light? That's a camera. Everything it sees goes straight to Abaddon. Right now it sees a loyal worker walking to a terminal. Let's keep it that way."

The player reads the camera table and sees the lobby camera's angle and field of view. The cone on the floor matches the numbers.

**Zolom:** "The numbers are the camera. The light on the floor is just the picture. Trust the numbers."

No changes here. The player learns that the world and the data are the same thing.

### Story 2: The Dead Eye (Floor 2)

The archives are full of cameras. Zolom remembers that one has been broken for years and nobody fixed it.

**Zolom:** "Every building has one camera nobody fixed. Find it."

The player filters the camera table for `power_state = 'off'` and finds `cam-archive-04`, the Dead Eye. It sits above a narrow aisle. That aisle is the safe path to the backup tapes.

This teaches `WHERE` with a purpose: the query shows the player which way to walk.

### Story 3: Look at the Wall (Floor 4)

The rescued people must cross the open hall to the Hideout. One sweeping camera covers the whole hall.

**Zolom:** "If it goes dark, they'll send someone. But if it's just looking at a wall, nobody will notice for hours. Guards get bored."

The player updates the camera: `movement = 'fixed'`, `angle = 270`. The camera stops and stares at the wall. The cone now covers only bricks. The rescued people walk past one by one.

**Zolom:** "Abaddon watches everyone, and right now it's watching a wall."

### Story 4: The Loop (Floor 3)

On the Operations floor, the big wall screens show every camera's live feed. A Sentinel guard bot stands in front of the screens.

The player switches off a camera, and its screen turns to static. The guard bot turns its head toward the screen and starts walking toward the sector the camera watches.

**Zolom:** "Bad idea. Static gets attention. Put it back and just turn it."

The player turns the camera back on and changes its angle instead. The screen shows an empty corner. The guard bot loses interest and goes back to its post.

This teaches that every change has a result someone can see, and that a small change is often better than a big one.

### Story 5: The Last Eye (Floor 5)

The Core has one camera that cannot be switched off. It has backup power on two circuits, and its angle is locked by the Sentinels.

**Zolom:** "Can't turn it. Can't switch it off. So we take its power."

The player joins cameras with PDUs to find both power lines and cuts them one by one. The first cut does nothing. After the second cut, the camera finally goes dark.

This ties together everything: cameras, PDUs, `JOIN` and `UPDATE`.

### Story link: cooling and cameras

In "The Heat Wave" (see the cooling system file), the player slows the Core's fans. But one camera in the cooling plant room watches the fan control panel.

**Zolom:** "If anyone sees that panel, they'll know someone slowed the fans. Point that camera at the pumps instead. Pumps are boring."

The player turns the plant room camera before touching the cooling. The order matters: change the camera first, then the fans.

## Lesson: why WHERE matters

If the player runs the `UPDATE` without `WHERE`, every camera on the floor turns at once. Every wall screen jumps together, the guard bots all turn around, and the alarm sounds. The player can reset the floor and try again.

## Fun ideas to make it feel like a game

- **Suspicion meter.** Every camera switched off fills the meter a little. Turning a camera fills it less. A full meter brings a guard bot.
- **Camera view.** The player can press a key while near a terminal to look through any camera. This shows them exactly what the Sentinels can see.
- **Zolom's comments.** Zolom reacts to clever moves, for example: "Pointing it at the coffee machine? Brave."
- **Hidden achievement.** Point every camera on a floor at the same spot without raising the alarm.

## Links to other assets

- **Power Distribution Unit:** every camera is a row in `world.devices`. If its sector or PDU goes off, the camera goes dark too.
- **Cooling system:** a camera watches the cooling controls. Turn it first.
- **NOC wall display:** shows each camera's feed. Static when a camera is off.
- **Patrol bot:** comes to check when a camera goes dark.

## Not decided yet

- Should a camera see the player only when the cone touches them, or is it purely a puzzle with no detection?
- How fast does a sweeping camera turn?
- Should the suspicion meter be in the first version or added later?
