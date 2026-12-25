CREATE TABLE ground_floor.desktop_placements (
    desktop_id text PRIMARY KEY REFERENCES ground_floor.desktops (desktop_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    x integer NOT NULL CHECK (x BETWEEN -32768 AND 32767),
    y integer NOT NULL CHECK (y BETWEEN -32768 AND 32767),
    width integer NOT NULL CHECK (width BETWEEN 1 AND 4096),
    height integer NOT NULL CHECK (height BETWEEN 1 AND 4096),
    layer integer NOT NULL DEFAULT 10 CHECK (layer BETWEEN -128 AND 127)
);

CREATE TABLE ground_floor.elevator_placements (
    elevator_id text PRIMARY KEY REFERENCES ground_floor.elevators (elevator_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    x integer NOT NULL CHECK (x BETWEEN -32768 AND 32767),
    y integer NOT NULL CHECK (y BETWEEN -32768 AND 32767),
    width integer NOT NULL CHECK (width BETWEEN 1 AND 4096),
    height integer NOT NULL CHECK (height BETWEEN 1 AND 4096),
    layer integer NOT NULL DEFAULT 10 CHECK (layer BETWEEN -128 AND 127)
);

INSERT INTO ground_floor.desktop_placements (desktop_id, x, y, width, height, layer)
SELECT desktop_id, x, y, width, height, layer FROM ground_floor.desktops;

INSERT INTO ground_floor.elevator_placements (elevator_id, x, y, width, height, layer)
SELECT elevator_id, x, y, width, height, layer FROM ground_floor.elevators;

CREATE OR REPLACE VIEW world.ground_props AS
SELECT 'objects'::text AS source, id, kind, x, y, width, height, layer,
       label, solid, asset_key AS "assetKey", cta_key AS "ctaKey", NULL::jsonb AS attrs
FROM world.objects
UNION ALL
SELECT 'desktops', desktop.desktop_id, 'desktop', placement.x, placement.y,
       placement.width, placement.height, placement.layer,
       desktop.label, desktop.solid, NULL, desktop.cta_key, NULL
FROM ground_floor.desktops AS desktop
JOIN ground_floor.desktop_placements AS placement USING (desktop_id)
UNION ALL
SELECT 'elevators', elevator.elevator_id, 'elevator', placement.x, placement.y,
       placement.width, placement.height, placement.layer,
       elevator.label, elevator.solid, NULL, elevator.cta_key,
       jsonb_build_object('doorState', elevator.door_state, 'currentFloor', elevator.current_floor)
FROM ground_floor.elevators AS elevator
JOIN ground_floor.elevator_placements AS placement USING (elevator_id);

ALTER TABLE ground_floor.desktops DROP COLUMN x, DROP COLUMN y, DROP COLUMN width,
    DROP COLUMN height, DROP COLUMN layer;
ALTER TABLE ground_floor.elevators DROP COLUMN x, DROP COLUMN y, DROP COLUMN width,
    DROP COLUMN height, DROP COLUMN layer;

GRANT SELECT, INSERT, DELETE ON ground_floor.desktop_placements,
    ground_floor.elevator_placements TO abaddon_player;
GRANT UPDATE (x, y, width, height, layer) ON ground_floor.desktop_placements,
    ground_floor.elevator_placements TO abaddon_player;
