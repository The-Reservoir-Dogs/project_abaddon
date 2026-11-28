CREATE SCHEMA ground_floor;

CREATE TABLE ground_floor.desktops (
    LIKE world.objects INCLUDING DEFAULTS INCLUDING CONSTRAINTS,
    desktop_id text PRIMARY KEY CHECK (length(desktop_id) BETWEEN 1 AND 80),
    operator_name text NOT NULL UNIQUE CHECK (length(operator_name) BETWEEN 1 AND 80)
);
ALTER TABLE ground_floor.desktops DROP COLUMN id, DROP COLUMN kind, DROP COLUMN asset_key, DROP CONSTRAINT objects_cta_key_check;
ALTER TABLE ground_floor.desktops ADD CHECK (cta_key IS NULL OR cta_key = 'desktop-contact');

CREATE TABLE ground_floor.elevators (
    LIKE world.objects INCLUDING DEFAULTS INCLUDING CONSTRAINTS,
    elevator_id text PRIMARY KEY CHECK (length(elevator_id) BETWEEN 1 AND 80),
    door_state text NOT NULL CHECK (door_state IN ('open', 'closed')),
    current_floor integer NOT NULL CHECK (current_floor BETWEEN 0 AND 5)
);
ALTER TABLE ground_floor.elevators DROP COLUMN id, DROP COLUMN kind, DROP COLUMN asset_key, DROP CONSTRAINT objects_cta_key_check;
ALTER TABLE ground_floor.elevators ADD CHECK (cta_key IS NULL OR cta_key = 'operate-lift');

CREATE OR REPLACE VIEW world.scene_objects AS
SELECT 'objects'::text AS source, id, kind, x, y, width, height, layer,
       label, solid, asset_key AS "assetKey", cta_key AS "ctaKey", NULL::jsonb AS attrs
FROM world.objects
UNION ALL
SELECT 'desktops', desktop_id, 'desktop', x, y, width, height, layer,
       label, solid, NULL, cta_key, NULL
FROM ground_floor.desktops
UNION ALL
SELECT 'elevators', elevator_id, 'elevator', x, y, width, height, layer,
       label, solid, NULL, cta_key, jsonb_build_object('doorState', door_state, 'currentFloor', current_floor)
FROM ground_floor.elevators;

GRANT USAGE ON SCHEMA ground_floor TO abaddon_player;
GRANT SELECT, INSERT, DELETE ON ground_floor.desktops, ground_floor.elevators TO abaddon_player;
GRANT UPDATE (x, y, width, height, layer, label, solid, cta_key, operator_name)
    ON ground_floor.desktops TO abaddon_player;
GRANT UPDATE (x, y, width, height, layer, label, solid, cta_key, door_state, current_floor)
    ON ground_floor.elevators TO abaddon_player;
