CREATE TABLE ground_floor.pdus (
    pdu_id text PRIMARY KEY CHECK (length(pdu_id) BETWEEN 1 AND 80),
    label text NOT NULL CHECK (length(label) BETWEEN 1 AND 80),
    power_state text NOT NULL DEFAULT 'on' CHECK (power_state IN ('on', 'off'))
);

CREATE TABLE ground_floor.sectors (
    sector_id text PRIMARY KEY CHECK (length(sector_id) BETWEEN 1 AND 80),
    pdu_id text NOT NULL REFERENCES ground_floor.pdus (pdu_id) ON UPDATE CASCADE,
    name text NOT NULL UNIQUE CHECK (length(name) BETWEEN 1 AND 80),
    power_state text NOT NULL DEFAULT 'on' CHECK (power_state IN ('on', 'off'))
);

CREATE TABLE ground_floor.devices (
    device_id text PRIMARY KEY CHECK (length(device_id) BETWEEN 1 AND 80),
    label text NOT NULL CHECK (length(label) BETWEEN 1 AND 80),
    device_type text NOT NULL CHECK (device_type IN ('server', 'camera', 'desktop', 'cooling')),
    sector_id text NOT NULL REFERENCES ground_floor.sectors (sector_id)
        ON DELETE RESTRICT ON UPDATE CASCADE,
    power_state text NOT NULL DEFAULT 'on' CHECK (power_state IN ('on', 'off'))
);

CREATE TABLE ground_floor.servers (
    server_id text PRIMARY KEY REFERENCES ground_floor.devices (device_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    aisle text NOT NULL DEFAULT 'cold' CHECK (aisle IN ('hot', 'cold')),
    temperature_c integer NOT NULL DEFAULT 28 CHECK (temperature_c BETWEEN 10 AND 90),
    workload integer NOT NULL DEFAULT 50 CHECK (workload BETWEEN 0 AND 100),
    CHECK (temperature_c < 45 OR workload <= 20)
);

CREATE TABLE ground_floor.missions (
    mission_id text PRIMARY KEY CHECK (length(mission_id) BETWEEN 1 AND 80),
    title text NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
    mission_type text NOT NULL CHECK (mission_type IN ('main', 'sub')),
    parent_mission_id text REFERENCES ground_floor.missions (mission_id) ON DELETE CASCADE,
    CHECK (mission_type = 'main' OR parent_mission_id IS NOT NULL)
);

CREATE VIEW ground_floor.device_power AS
SELECT device.device_id, device.label,
       device.power_state = 'on' AND sector.power_state = 'on' AND pdu.power_state = 'on' AS has_power
FROM ground_floor.devices AS device
JOIN ground_floor.sectors AS sector USING (sector_id)
JOIN ground_floor.pdus AS pdu USING (pdu_id);
