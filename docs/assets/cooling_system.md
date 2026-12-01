# Cooling System

## What it is

Servers turn electricity into heat. Without cooling, a server room gets hot within minutes and the machines shut themselves down to avoid damage. The cooling system keeps the room at a safe temperature so the servers can keep running.

In a real data centre, cooling is one of the most important systems. If it stops, everything else stops soon after.

In Abaddon, cooling keeps the Sentinels' servers alive. If the player slows or stops the cooling, the servers start to overheat. This gives the player a way to weaken Abaddon by changing the data.

## Cooling units in the game

| Unit | What it does | In the game now |
|---|---|---|
| Air handler | A large fan unit that pushes cold air into the server room and pulls hot air out. | `server-air-handler`, `reactor-air-handler` |
| Coolant pump | Pushes cold liquid through pipes to carry heat away from machines. | `coolant-pump-01` (Coolant Loop A), `coolant-pump-02` (Coolant Loop B) |

Both units are on the Ground Floor. Today they appear as props only. They have no cooling data yet.

## Main attributes

Every cooling unit has two main attributes.

### 1. Power state (on / off)

Shows whether the unit is running.

| Value | Meaning | What the player sees |
|---|---|---|
| `on` | The unit is running and cooling. | Fan spins, status light is green, running sound plays. |
| `off` | The unit is stopped. No cooling. | Fan stops, status light is red, no sound. |

**Why it matters:** One unit that is off is a warning. If all units serving a room are off, that room starts to overheat.

### 2. Fan speed (RPM)

RPM means revolutions per minute: how fast the fan spins. Faster fans move more air and cool more.

| RPM range | Meaning | What the player sees |
|---|---|---|
| `0` | Stopped | Fan still |
| `1 – 799` | Low speed, weak cooling | Fan turns slowly |
| `800 – 2400` | Normal speed, good cooling | Fan spins steadily |
| `2401 – 3000` | Maximum speed, strongest cooling, loud | Fan spins fast, louder sound |

**Why it matters:** RPM controls how much cooling the unit gives. The player can slow a fan down without switching it off, which is quieter and harder for the Sentinels to notice.

## How the two attributes work together

The two attributes must always agree:

| Power state | Fan RPM | Allowed? |
|---|---|---|
| `on` | `1 – 3000` | Yes |
| `off` | `0` | Yes |
| `on` | `0` | No. A running unit must spin. |
| `off` | more than `0` | No. A stopped unit cannot spin. |

The database rejects any change that breaks these rules. This teaches the player that a database can protect itself from impossible data.

## Sub-attributes

These are supporting details. They help the world feel real but are not the main focus.

| Attribute | Meaning | Example |
|---|---|---|
| `unit_id` | Unique name of the unit | `coolant-pump-01` |
| `label` | Name shown in the world | `Coolant Loop A` |
| `unit_type` | Air handler or coolant pump | `air-handler` |
| `device_id` | Its row in `world.devices`. Gives it a sector and power. | `coolant-pump-01` |
| `cools_sector_id` | The sector it sends cold to | `sec-core-control` |

## Example table

```sql
CREATE TABLE world.cooling_units (
    unit_id         text PRIMARY KEY REFERENCES world.devices (device_id) ON DELETE CASCADE,
    label           text NOT NULL,
    unit_type       text NOT NULL CHECK (unit_type IN ('air-handler', 'coolant-pump')),
    cools_sector_id text NOT NULL REFERENCES world.sectors (sector_id),
    power_state     text NOT NULL DEFAULT 'on' CHECK (power_state IN ('on', 'off')),
    fan_rpm         integer NOT NULL DEFAULT 1200 CHECK (fan_rpm BETWEEN 0 AND 3000),
    CHECK (
        (power_state = 'on'  AND fan_rpm > 0) OR
        (power_state = 'off' AND fan_rpm = 0)
    )
);
```

`unit_id` is also a `device_id`. Every cooling unit is a device first, so it sits in a sector and gets power the same way as everything else (see the PDU file). Its own `power_state` is the switch on the unit. Whether it really runs is `world.device_power.has_power`.

`cools_sector_id` is the link that makes cooling matter: it says which sector loses cold when this unit slows down.

## Example queries

See all cooling units:

```sql
SELECT label, power_state, fan_rpm
FROM world.cooling_units;
```

Find units that are running slowly:

```sql
SELECT label, fan_rpm
FROM world.cooling_units
WHERE power_state = 'on' AND fan_rpm < 800;
```

Slow down one fan (quiet sabotage):

```sql
UPDATE world.cooling_units
SET fan_rpm = 400
WHERE unit_id = 'server-air-handler';
```

See which servers each unit keeps cool:

```sql
SELECT c.label AS unit, sv.label AS server, sv.role
FROM world.cooling_units c
JOIN world.devices d ON d.sector_id = c.cools_sector_id
JOIN world.servers sv ON sv.server_id = d.device_id;
```

Switch one unit off:

```sql
UPDATE world.cooling_units
SET power_state = 'off', fan_rpm = 0
WHERE unit_id = 'coolant-pump-01';
```

## Story: The Heat Wave (Floor 4 into Floor 5)

The Core on Floor 5 is sealed. Zolom knows one weakness: Abaddon's controllers run hot, and if they get too warm they shut down for safety and restart in maintenance mode. In maintenance mode, the Core doors open for technicians.

**Zolom:** "The Core is cooled from down here. Air handlers push the cold air up and coolant pumps carry the heat away. Let's see what they're doing."

The player reads the cooling table and sees every unit running at normal speed.

**Zolom:** "If we switch them all off, alarms go off everywhere. Slow them down instead. Quietly."

The player lowers the fan speed on the air handler that feeds the Core. The fan slows, the hum drops, and the temperature screen on the wall starts to climb.

**Zolom:** "Good. Now the pump on Loop A. Not Loop B. Loop B cools the shelter where our people are hiding."

The player has to use `WHERE` carefully to pick the right pump. If they slow Loop B by mistake, the shelter starts to heat up and the rescued people complain until the player fixes it.

After a short wait, the Core reports overheating and switches to maintenance mode. The Core doors unlock.

**Zolom:** "They built a machine that controls everyone, and it still needs a fan. Go."

### Lesson: why WHERE matters

If the player runs the `UPDATE` without `WHERE`, every unit slows down, including the shelter's. The whole floor heats up, the alarm sounds, and the player has to reset the floor.

## Links to other assets

- **Power Distribution Unit:** every cooling unit is a row in `world.devices`. If its sector or PDU goes off, the unit stops, even if its own state still says `on`.
- **Server:** `cools_sector_id` joins to the servers in that sector. In the Core, Loop C cools the chip-control servers and Loop D cools the memory servers. Slowing the wrong loop cooks the memories.
- **Desktop workstation:** the facilities engineer's desk holds the note "Loop A: Core control. Loop B: shelter."
- **Network switch:** Abaddon controls fan speed over the `facility` lane. Moving the cooling controller's port off that lane hides the rising temperature.
- **Alarm:** overheat alarms watch each sector. The player silences the Core's alarm before slowing its fans.
- **Surveillance camera:** a camera watches the cooling control panel. The player turns it away before slowing the fans.
- **Vent:** the air handlers make cold air; the vents decide where it goes. Moving air with dampers heats the Core without touching the Shelter's cooling.
- **Generator:** during a blackout, the generator can drop the Cooling Plant on purpose. The Core heats up on its own, but so does the Shelter.

## Importance in the story

- **Safe to read on Floor 1.** The player can look at the cooling data while learning `SELECT` and `WHERE`.
- **Useful for writes on Floor 4.** The player learns `UPDATE` by changing a fan's speed or turning a unit off.
- **A lesson about careful changes.** An `UPDATE` without `WHERE` changes every unit at once. If all units go off, the whole room overheats and the Sentinels notice. This shows why `WHERE` matters.
- **Ties into Floor 5.** Overheating servers can be part of the final shutdown of Abaddon.

## Not decided yet

- Should the room temperature rise in the game when cooling is low, or should cooling only change how the units look?
- Does switching off cooling raise an alarm, and how fast?
- Should a unit be allowed to break and stop on its own as a story event?
