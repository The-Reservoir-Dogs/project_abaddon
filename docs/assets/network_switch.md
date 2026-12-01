# Network Switch

## What it is

A network switch connects computers so they can talk to each other. It is a flat metal box with many sockets, called ports. Each port has a cable to a server, a camera, a door lock or another switch. When one device sends a message, the switch passes it to the right port.

In a real data centre, switches are built like a tree. One big switch at the top (the **core switch**) connects to smaller switches in each room, and those connect to the devices. Messages travel up and down this tree. If one switch goes down, every device below it is cut off.

In Abaddon, switches are the roads that Abaddon's orders travel on. A Core server decides "Mara, return to your desk." That order travels from the Core through the switches, floor by floor, until it reaches Mara's chip. Servers are Abaddon's brain. Switches are its nerves.

The player cannot destroy the brain at first. But they can cut the nerves.

## Where it appears

| Floor | Use |
|---|---|
| Floor 1 | One small switch in the server room. The player reads it and sees what it connects. |
| Floor 2 | The archive switch. The player follows links to find where backups are sent. |
| Floor 3 | Many switches. The player cuts one link to free a group of people for a short time. |
| Floor 4 | The player uses a forgotten switch to listen to Abaddon's traffic. |
| Floor 5 | The core switch. Every order in the building passes through it. |

## Main attributes

### 1. Link state (up / down)

Shows whether the switch is passing messages.

| Value | Meaning | What the player sees |
|---|---|---|
| `up` | Messages flow through. | Port lights blink green very fast. Thin glowing lines run along the cable trays. |
| `down` | Nothing passes. Everything below it is cut off. | Port lights go dark. The glowing lines stop at this switch. |

**Why it matters:** Taking one switch down cuts off every device connected below it. One change can silence a whole room. But Abaddon notices dead links quickly.

### 2. Uplink (which switch it connects to above)

Every switch records the switch above it in the tree. The core switch is at the top and has no uplink (`NULL`).

```text
core-switch                 (uplink: NULL)
├── sw-floor-1              (uplink: core-switch)
│   ├── sw-server-room      (uplink: sw-floor-1)
│   └── sw-lobby            (uplink: sw-floor-1)
└── sw-floor-2              (uplink: core-switch)
    └── sw-archives         (uplink: sw-floor-2)
```

Every device (server, camera, door, chip reader) also records which switch it is plugged into.

**Why it matters:** The uplink turns the network into a map. To know whether a device can hear Abaddon, the player follows the path upward: device → switch → switch → core. If any switch on that path is `down`, the device is cut off.

This is the game's best place to teach joins. Joining a table with itself (`switch` to its `uplink`) lets the player climb the tree one step at a time.

## Extra attributes

### Traffic

How busy the switch is, as a percentage from `0` to `100`.

- Below 70: normal.
- 70 to 100: busy. Messages slow down and port lights blink frantically.
- A switch that is `down` has traffic `0`.

**Why it matters:** Traffic shows where Abaddon is working hardest right now. A sudden spike on a switch means something is happening on that floor: a search, a wipe, a lockdown. The player can read traffic like a radar.

### Lane (VLAN)

Real switches split traffic into separate lanes called VLANs, so different kinds of messages never mix. In Abaddon, each port belongs to one lane.

| Lane | What travels on it |
|---|---|
| `control` | Orders sent to people's chips. |
| `cameras` | Video from surveillance cameras. |
| `facility` | Cooling, power and door controls. |
| `staff` | Normal work for the desktops. |

**Why it matters:** The player does not always need to take a whole switch down. Moving a single port to a different lane quietly cuts one device off from its orders while everything else keeps working. Abaddon sees a working switch and does not notice.

## Sub-attributes

| Attribute | Meaning | Example |
|---|---|---|
| `switch_id` | Unique name | `sw-archives` |
| `label` | Name on the front panel | `Archive Switch` |
| `switch_id` is also a `device_id` | Its row in `world.devices`. Gives it a sector and power. | `sw-archives` |
| `port_count` | How many sockets it has | `24` |

## Rules the database protects

- A switch cannot be its own uplink.
- An uplink must be a switch that exists.
- Traffic must be between `0` and `100`, and must be `0` when the switch is `down`.
- Only the core switch may have no uplink.

## Example tables

```sql
CREATE TABLE world.switches (
    switch_id  text PRIMARY KEY REFERENCES world.devices (device_id) ON DELETE CASCADE,
    label      text NOT NULL,
    uplink_id  text REFERENCES world.switches (switch_id),
    link_state text NOT NULL DEFAULT 'up' CHECK (link_state IN ('up', 'down')),
    traffic    integer NOT NULL DEFAULT 30 CHECK (traffic BETWEEN 0 AND 100),
    port_count integer NOT NULL DEFAULT 24 CHECK (port_count BETWEEN 4 AND 48),
    CHECK (uplink_id IS NULL OR uplink_id <> switch_id),
    CHECK (link_state = 'up' OR traffic = 0)
);

CREATE TABLE world.ports (
    switch_id text NOT NULL REFERENCES world.switches (switch_id),
    port      integer NOT NULL,
    device_id text NOT NULL UNIQUE REFERENCES world.devices (device_id) ON DELETE CASCADE,
    lane      text NOT NULL CHECK (lane IN ('control', 'cameras', 'facility', 'staff')),
    PRIMARY KEY (switch_id, port)
);
```

Every port points at a real device, and each device has only one port. A switch is also a device, so a switch can lose power like anything else. Then every device on its ports is cut off too.

## Example queries

See every switch and how busy it is:

```sql
SELECT label, link_state, traffic
FROM world.switches
ORDER BY traffic DESC;
```

Find what is plugged into one switch:

```sql
SELECT port, device_id, lane
FROM world.ports
WHERE switch_id = 'sw-archives';
```

Climb one step up the tree (join a table with itself):

```sql
SELECT s.label AS switch, up.label AS connects_to
FROM world.switches s
JOIN world.switches up ON up.switch_id = s.uplink_id;
```

Quietly move one device to another lane:

```sql
UPDATE world.ports
SET lane = 'staff'
WHERE switch_id = 'sw-ops-02' AND port = 7;
```

## Stories

### Story 1: Follow the Light (Floor 1)

In the server room, thin glowing lines run along the ceiling trays into a small box with blinking lights.

**Zolom:** "Those lights are messages. Every blink is Abaddon talking to someone. Want to know who it's talking to on this floor?"

The player reads the ports table for the ground floor switch. One port on the `control` lane leads to `chip-reader-intake`, the reader at the player's own desk.

**Zolom:** "That's the cable that told you what to think every morning. Still blinking. Still trying."

### Story 2: Where Do the Memories Go? (Floor 2)

The player finds out that backups do not stay in the archives. Every night, something sends them somewhere else.

**Zolom:** "Follow the cable. Find where it ends."

The player starts at the archive switch and follows the uplinks: `sw-archives` → `sw-floor-2` → `core-switch`. The memories travel straight to the Core.

**Zolom:** "So that's where the copies go. Abaddon doesn't just erase people. It keeps them."

This is the first join on the same table. Each step up the tree is one more query, and each one reveals a little more of the map.

### Story 3: Five Minutes of Freedom (Floor 3)

The Operations floor is full of workers under Abaddon's control. One switch, `sw-ops-02`, carries the `control` lane for one team.

**Zolom:** "Take that switch down and their chips go quiet. They'll wake up, just for a few minutes, before Abaddon notices and brings the link back."

The player sets `sw-ops-02` to `down`. Across the room, six workers stop typing. They look around, confused. One of them, the technician the player needs to find, looks straight at the player.

Five minutes later, the link comes back and they go back to work. But the technician has seen the player, and she remembers.

### Story 4: The Quiet Lane (Floor 3)

Taking a switch down was loud: an alarm went off and a guard bot came. Zolom has a better idea.

**Zolom:** "Don't cut the road. Move one car to a different road."

The player finds the technician's chip reader on `sw-ops-02` and moves its port from the `control` lane to the `staff` lane. The switch stays `up`. The traffic looks normal. No alarm. But the technician stops receiving orders, for good.

This teaches the difference between a big change and a precise one. One row, one column, one person freed.

### Story 5: The Spy Switch (Floor 4)

In the forgotten Graveyard room, there is an old switch next to the old servers. Its uplink is still connected to the core switch.

The player connects the Graveyard switch to the `control` lane in listen-only mode. Now the player can watch the `traffic` numbers of every switch in the building and see where Abaddon is busy.

**Zolom:** "We can hear them now. When traffic spikes on a floor, something bad is happening there. When it drops, that floor is safe."

From this point, the player can query traffic before every move, like checking the weather.

### Story 6: Cut the Nerve (Floor 5)

In the Core, every order passes through the core switch. Taking it down would free everyone at once, but the core switch has a backup link, and Abaddon guards it with a `critical` alarm.

The player must:

1. Find every switch that uses the core switch as its uplink.
2. Find the backup switch that would take over.
3. Move the floor switches to the backup's lanes so their `control` traffic goes nowhere.
4. Only then take the core switch down.

When it goes down, the glowing lines across the whole building fade, floor by floor, from the top down.

**Zolom:** "Abaddon is still thinking. It just can't talk to anyone anymore."

### Story link: cooling and switches

The cooling units do not decide their own fan speed. Abaddon reads the temperature from each unit and sends back orders over the `facility` lane.

In "The Heat Wave" (see the cooling system file), slowing the fans is risky because Abaddon would see the temperature climbing and speed them back up.

**Zolom:** "Before you slow anything, blind it. Move the cooling controller's port off the facility lane. Abaddon will keep seeing the last reading, nice and cool, forever."

The player moves the port first, then slows the fans. On Abaddon's screens, the Core is calm and cool. In reality, it is heating up.

This links three assets in one plan: switch first, then cooling, then servers heat up.

## Lesson: why WHERE matters

If the player runs an `UPDATE` without `WHERE` on switches, every switch on the floor goes `down`. The whole floor is cut off at once, every alarm on the network goes off, and every chip on the floor goes silent. Abaddon sends a lockdown. The player can reset the floor and try again.

## Fun ideas to make it feel like a game

- **Signal lines.** Glowing lines along the ceiling show messages moving through the tree. When a switch goes down, the lines stop there. The player can see the network without a single query.
- **Path finder.** A puzzle where the player must trace a device all the way to the core switch, one join at a time, like solving a maze.
- **Traffic radar.** After the Spy Switch story, a small radar shows traffic on every floor. Spikes warn the player of danger.
- **Ghost messages.** Near a busy `control` port, the player sees short orders floating past, for example: "Rowan: report to Floor 3." Cutting the port makes them stop mid-sentence.
- **Surgeon achievement.** Free a person by moving a single port, with no switch going down and no alarm.

## Links to other assets

- **Server:** servers send orders through switches. A server is useless if its switch is down.
- **Surveillance camera:** camera video travels on the `cameras` lane. Moving a camera's port blinds Abaddon without switching the camera off.
- **Cooling system:** cooling is controlled over the `facility` lane. Cut it first, then slow the fans.
- **Power Distribution Unit:** every switch is a row in `world.devices`. A sector or PDU going off takes its switches down too.
- **Alarm:** switches going down set off alarms. The core switch has a `critical` one.

## Not decided yet

- Should Abaddon bring a downed link back automatically after some time?
- How deep should the tree go? Two or three levels is enough to teach joins without getting confusing.
- Should the player see glowing signal lines from the start, or unlock them later?
