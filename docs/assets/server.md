# Server

## What it is

A server is a powerful computer with no screen or keyboard. It sits in a metal rack with many other servers and runs all day and night. In a real data centre, servers store data, run programs and answer requests from other computers.

Servers make a lot of heat. Real data centres line them up in rows so that cold air goes into the front of each server and hot air comes out the back. The rows facing each other at the front make a **cold aisle**. The rows facing each other at the back make a **hot aisle**. Keeping these two apart is how a data centre stays cool.

In Abaddon, servers are where Abaddon actually lives. Every chip in every person's head is controlled by a server in this building. Every stolen memory is stored on a server. If the player wants to change the world, servers are where the real work happens.

## Where it appears

| Floor | Use |
|---|---|
| Floor 1 | A small server room. The player reads server data for the first time. |
| Floor 2 | Archive servers store memory backups. |
| Floor 3 | Operations servers run the staff and bot schedules. |
| Floor 4 | Old, forgotten servers. The player can use them. |
| Floor 5 | The Core servers that run Abaddon itself. |

## Main attributes

### 1. Temperature

How hot the server is, in degrees Celsius. In the game, the number is shown as a heat state with its own colour.

| Temperature | Heat state | What the player sees |
|---|---|---|
| Below 25 °C | `cold` | Blue status lights. Quiet fans. Frost-blue glow on the cold aisle floor. |
| 25 – 34 °C | `normal` | Green lights. Steady hum. |
| 35 – 44 °C | `hot` | Orange lights. Fans get loud. Heat shimmer rises from the back. |
| 45 °C and above | `overheating` | Red lights flash. The server slows itself down and may shut off. |

**Why it matters:** Temperature is the server's health bar. A cold server is safe and strong. A hot server is under stress. An overheating server is about to fail. The player can see the whole room's health just by looking at the colours.

### 2. Aisle (hot / cold)

Which side of the server faces the player's aisle.

| Value | Meaning | What the player sees |
|---|---|---|
| `cold` | The front of the server faces this aisle. Cold air goes in here. | Cool blue floor, quiet, easy to walk. |
| `hot` | The back of the server faces this aisle. Hot air comes out here. | Warm orange floor, loud fans, heat haze. |

**Why it matters:** If a server is turned the wrong way, it blows hot air into the cold aisle. The servers next to it breathe that hot air and start to heat up too. One wrong server can slowly cook a whole row. This makes the aisle a simple but powerful puzzle: the player can turn one server around to cause trouble far away.

## Extra attributes

These two are strongly linked to temperature.

### Workload

How hard the server is working, as a percentage from `0` to `100`.

- More work means more heat. A server at `90` gets hot fast.
- A server at `0` is idle and cools down.
- If the server is overheating, it automatically drops its workload to protect itself. This is called throttling.

**Why it matters:** Workload is the link between what a server does and how hot it gets. The player can move work from one server to another to heat one up or cool one down.

### Role

What the server does for Abaddon.

| Value | What it runs |
|---|---|
| `chip-control` | Sends orders to people's chips. |
| `memory-store` | Keeps the backups of stolen memories. |
| `surveillance` | Records video from the cameras. |
| `scheduling` | Tells staff and bots where to work. |
| `idle` | Does nothing. Forgotten or spare. |

**Why it matters:** Role tells the player which servers matter. Overheating a `surveillance` server blinds the cameras. Overheating a `chip-control` server frees the people it controls. Overheating a `memory-store` server could destroy the memories the player is trying to save. The player must choose carefully.

## Sub-attributes

| Attribute | Meaning | Example |
|---|---|---|
| `server_id` | Unique name | `srv-core-07` |
| `label` | Name shown on the front panel | `Core Node 7` |
| `rack_id` | Rack it sits in | `rack-c2` |
| `server_id` is also a `device_id` | Its row in `world.devices`. Gives it a sector and power. | `srv-core-07` |
| `power_state` | Whether the server is running | `on` / `off` |

## Rules the database protects

- Temperature must be between `10` and `90`.
- Workload must be between `0` and `100`.
- A server that is `off` must have a workload of `0`.
- An `overheating` server cannot have a workload above `20`. It must throttle.

## Example table

```sql
CREATE TABLE world.servers (
    server_id     text PRIMARY KEY REFERENCES world.devices (device_id) ON DELETE CASCADE,
    label         text NOT NULL,
    rack_id       text NOT NULL,
    role          text NOT NULL CHECK (role IN ('chip-control', 'memory-store', 'surveillance', 'scheduling', 'idle')),
    power_state   text NOT NULL DEFAULT 'on' CHECK (power_state IN ('on', 'off')),
    aisle         text NOT NULL DEFAULT 'cold' CHECK (aisle IN ('hot', 'cold')),
    temperature_c integer NOT NULL DEFAULT 28 CHECK (temperature_c BETWEEN 10 AND 90),
    workload      integer NOT NULL DEFAULT 50 CHECK (workload BETWEEN 0 AND 100),
    CHECK (power_state = 'on' OR workload = 0),
    CHECK (temperature_c < 45 OR workload <= 20)
);
```

The heat state (`cold`, `normal`, `hot`, `overheating`) is worked out from `temperature_c`. It is not stored separately, so the two can never disagree.

A server's cooling is found through its sector: `servers` → `devices` (sector) → `cooling_units.cools_sector_id`. No extra column needed.

## Example queries

See the hottest servers first:

```sql
SELECT label, temperature_c, workload
FROM world.servers
ORDER BY temperature_c DESC;
```

Find servers facing the wrong way (front in the hot aisle):

```sql
SELECT label, rack_id
FROM world.servers
WHERE aisle = 'hot';
```

Find every server that controls chips:

```sql
SELECT label, temperature_c
FROM world.servers
WHERE role = 'chip-control';
```

Move work onto one server to heat it up:

```sql
UPDATE world.servers
SET workload = 95
WHERE server_id = 'srv-ops-03';
```

## Stories

### Story 1: The Heartbeat (Floor 1)

The player walks into the small server room on the ground floor. Blue lights, a cold breeze and a steady hum.

**Zolom:** "Hear that? That's Abaddon breathing. Every one of these boxes is thinking about someone. One of them is thinking about you."

The player reads the server table and filters for `role = 'chip-control'`. One server is labelled `Intake Block`. It controls the chips of everyone on the ground floor, including the player's.

**Zolom:** "We don't touch it yet. But now you know what we're fighting. It's not a monster. It's a row of hot boxes."

### Story 2: The Server With Your Name (Floor 2)

In the archives, every `memory-store` server holds the backups of a group of people. The player's own backup is somewhere in this room.

The player sorts the servers by temperature. One `memory-store` server is much hotter than the others and close to overheating.

**Zolom:** "That one's full and failing. If it dies, everything on it is gone. And look whose block it is."

It is the server with the player's own memories. The player must lower its workload before restoring anyone. This gives the first `UPDATE` on servers a personal reason: the player is saving themselves.

### Story 3: Wrong Way Round (Floor 3)

The Operations floor has a long row of `scheduling` servers. Zolom needs one of them to fail so the bots lose their orders for a few minutes.

**Zolom:** "Don't attack it. Annoy it. Turn the server next to it around."

The player changes one server's `aisle` from `cold` to `hot`. In the world, the server's glow flips from blue to orange. Hot air now blows straight into the next server. Its temperature climbs, slowly, until it throttles. Across the floor, bots stop and stand still, waiting for orders that never come.

**Zolom:** "Three minutes of confused robots. Move."

This teaches that one row can affect another, and that data changes have chains of effects.

### Story 4: The Graveyard (Floor 4)

At the back of the Hideout floor is a dusty room of old servers. Every one is `off` and has the role `idle`.

**Zolom:** "Abaddon forgot these. Which means Abaddon doesn't watch them."

The player switches one old server on and changes its role to `surveillance`. It starts recording a copy of the camera feeds, but only for the player. From now on, the player can check cameras without the Sentinels knowing.

This turns `UPDATE` into building: the player makes a new tool out of something forgotten.

### Story 5: Melt the Mind (Floor 5)

The Core holds the main `chip-control` servers for the whole building. They are cold, quiet and perfectly cared for.

The player must overheat them, but carefully. The `memory-store` servers sit in the same row. If they overheat too, the stolen memories are lost forever.

The player:

1. Lists every server in the Core and its role.
2. Moves all workload from the `memory-store` servers to the `chip-control` servers, so the memory servers cool down.
3. Turns the `chip-control` servers to face the hot aisle.

The chip-control servers climb from green to orange to red. One by one, they throttle and shut off. With each one, a group of people somewhere in the building blink and look around, free.

**Zolom:** "Keep the memories cold. Let the control burn."

### Story link: cooling and servers

Servers and cooling are two halves of the same system. The cooling units push cold air into the cold aisle. The servers breathe it in and push hot air out.

In "The Heat Wave" (see the cooling system file), the player slows the Core's air handler. Now the story is clear: slowing the fan does not do anything on its own. It works because the Core servers lose their cold air and start heating up.

A new twist: the Core has its own two pumps. Loop C cools the `chip-control` servers and Loop D cools the `memory-store` servers. (Loops A and B are the lower-floor pumps from the cooling file. Loop B cools the Shelter.) If the player slows the wrong loop, the memories start to cook instead.

**Zolom:** "Read the cooling, read the servers, join them. Then decide. Slow is fine. Wrong is forever."

This is where the player first joins servers with cooling units to see which loop cools which server:

```sql
SELECT sv.label, sv.role, c.label AS cooled_by
FROM world.servers sv
JOIN world.devices d ON d.device_id = sv.server_id
JOIN world.cooling_units c ON c.cools_sector_id = d.sector_id
WHERE sv.role IN ('chip-control', 'memory-store');
```

## Lesson: why WHERE matters

If the player runs an `UPDATE` without `WHERE` on servers, every server on the floor changes. Setting every workload to `100` heats up the whole room, including the memory servers. Turning every server to the hot aisle starts a chain of overheating, and the high alarm locks the floor down. The player can reset the floor and try again.

## Fun ideas to make it feel like a game

- **Heat vision.** A key that shows the room as a heat map: blue for cold, red for hot. Good for finding problems fast.
- **Server whispers.** Walking close to a `chip-control` server shows a short line of what it is ordering right now, for example: "Mara: return to desk." It makes the servers feel alive and creepy.
- **Chain reaction.** One wrong-way server heats its neighbours, one after another. The player watches the colour spread down the row.
- **Personal stakes.** The server that holds the player's memories appears on several floors. Protecting it is a running side goal.
- **Cool hands achievement.** Finish the Core without any `memory-store` server going above `normal`.

## Links to other assets

- **Cooling system:** cold air from air handlers and pumps keeps servers cool. Slow cooling means hotter servers.
- **Power Distribution Unit:** every server is a row in `world.devices`. If its sector or PDU goes off, the server goes off.
- **Alarm:** each server has an overheat alarm. `memory-store` and `chip-control` alarms are `high`.
- **Surveillance camera:** `surveillance` servers record the cameras. If they fail, the cameras go blind.
- **Server rack:** servers sit in racks. A rack shows the heat of the servers inside it.

## Not decided yet

- Should temperature change slowly over time in the game, or jump straight to its new value after a write?
- Should turning a server around be done by changing `aisle`, or by changing its position in the world?
- Should the Graveyard server's secret camera access be a real game feature?
