ALTER TABLE world.npcs SET SCHEMA ground_floor;
ALTER TABLE ground_floor.npcs RENAME TO staff;
ALTER TABLE ground_floor.staff RENAME COLUMN id TO staff_id;
ALTER TABLE ground_floor.staff ALTER COLUMN staff_id
    SET DEFAULT world.next_id('npc', 'ground_floor.staff', 'staff_id');

CREATE TABLE ground_floor.staff_placements (
    staff_id text PRIMARY KEY REFERENCES ground_floor.staff (staff_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    x integer NOT NULL CHECK (x BETWEEN 0 AND 2784),
    y integer NOT NULL CHECK (y BETWEEN 0 AND 2136)
);
INSERT INTO ground_floor.staff_placements (staff_id, x, y)
SELECT staff_id, x, y FROM ground_floor.staff;

ALTER TABLE world.objects SET SCHEMA ground_floor;
ALTER TABLE ground_floor.objects RENAME TO props;
ALTER TABLE ground_floor.props RENAME COLUMN id TO prop_id;
ALTER TABLE ground_floor.props ALTER COLUMN prop_id
    SET DEFAULT world.next_id('obj', 'ground_floor.props', 'prop_id');

CREATE TABLE ground_floor.prop_placements (
    prop_id text PRIMARY KEY REFERENCES ground_floor.props (prop_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    x integer NOT NULL CHECK (x BETWEEN -32768 AND 32767),
    y integer NOT NULL CHECK (y BETWEEN -32768 AND 32767),
    width integer NOT NULL CHECK (width BETWEEN 1 AND 4096),
    height integer NOT NULL CHECK (height BETWEEN 1 AND 4096),
    layer integer NOT NULL DEFAULT 0 CHECK (layer BETWEEN -128 AND 127),
    rotation integer NOT NULL DEFAULT 0 CHECK (rotation BETWEEN 0 AND 359)
);
INSERT INTO ground_floor.prop_placements (prop_id, x, y, width, height, layer, rotation)
SELECT prop_id, x, y, width, height, layer, rotation FROM ground_floor.props;

CREATE OR REPLACE VIEW world.ground_props AS
SELECT 'props'::text AS source, prop.prop_id AS id, prop.kind, placement.x, placement.y,
       placement.width, placement.height, placement.layer, prop.label, prop.solid,
       prop.asset_key AS "assetKey", prop.cta_key AS "ctaKey",
       CASE WHEN server.server_id IS NULL AND placement.rotation = 0 THEN NULL ELSE
           jsonb_strip_nulls(jsonb_build_object(
               'temperatureC', server.temperature_c, 'workload', server.workload,
               'aisle', server.aisle,
               'powerState', CASE WHEN server.server_id IS NULL THEN NULL WHEN power.has_power THEN 'on' ELSE 'off' END,
               'rotation', NULLIF(placement.rotation, 0)
           )) END AS attrs
FROM ground_floor.props AS prop
JOIN ground_floor.prop_placements AS placement USING (prop_id)
LEFT JOIN ground_floor.servers AS server ON server.server_id = prop.prop_id
LEFT JOIN ground_floor.device_power AS power ON power.device_id = prop.prop_id
UNION ALL
SELECT 'desktops', desktop.desktop_id, 'desktop', placement.x, placement.y,
       placement.width, placement.height, placement.layer,
       desktop.label, desktop.solid, NULL, desktop.cta_key,
       CASE WHEN power.has_power IS FALSE THEN jsonb_build_object('powerState', 'off') END
FROM ground_floor.desktops AS desktop
JOIN ground_floor.desktop_placements AS placement USING (desktop_id)
LEFT JOIN ground_floor.device_power AS power ON power.device_id = desktop.desktop_id
UNION ALL
SELECT 'elevators', elevator.elevator_id, 'elevator', placement.x, placement.y,
       placement.width, placement.height, placement.layer,
       elevator.label, elevator.solid, NULL, elevator.cta_key,
       jsonb_build_object('doorState', elevator.door_state, 'currentFloor', elevator.current_floor)
FROM ground_floor.elevators AS elevator
JOIN ground_floor.elevator_placements AS placement USING (elevator_id);

CREATE OR REPLACE VIEW world.scene_objects AS
SELECT * FROM world.ground_props
UNION ALL
SELECT 'staff', staff.staff_id, 'npc', placement.x, placement.y, 32, 40, 21,
       staff.name, false, NULL, 'inspect-npc', jsonb_build_object(
           'job', staff.job, 'avatar', staff.avatar, 'behavior', staff.behavior,
           'wanderRadius', staff.wander_radius, 'speed', staff.speed
       )
FROM ground_floor.staff AS staff
JOIN ground_floor.staff_placements AS placement USING (staff_id);

ALTER TABLE ground_floor.staff DROP COLUMN x, DROP COLUMN y;
ALTER TABLE ground_floor.props DROP COLUMN x, DROP COLUMN y, DROP COLUMN width,
    DROP COLUMN height, DROP COLUMN layer, DROP COLUMN rotation;

GRANT SELECT, INSERT, DELETE ON ground_floor.staff_placements,
    ground_floor.prop_placements TO abaddon_player;
GRANT UPDATE (x, y) ON ground_floor.staff_placements TO abaddon_player;
GRANT UPDATE (x, y, width, height, layer, rotation) ON ground_floor.prop_placements TO abaddon_player;
