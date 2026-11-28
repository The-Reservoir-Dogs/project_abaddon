CREATE TABLE world.npcs (
    id text PRIMARY KEY CHECK (length(id) BETWEEN 1 AND 80),
    name text NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
    job text NOT NULL CHECK (length(job) BETWEEN 1 AND 80),
    x integer NOT NULL CHECK (x BETWEEN 26 AND 1222),
    y integer NOT NULL CHECK (y BETWEEN 52 AND 734),
    avatar text NOT NULL DEFAULT 'teal' CHECK (avatar IN ('teal', 'amber', 'violet')),
    behavior text NOT NULL DEFAULT 'idle' CHECK (behavior IN ('idle', 'wander')),
    wander_radius integer NOT NULL DEFAULT 96 CHECK (wander_radius BETWEEN 16 AND 192),
    speed integer NOT NULL DEFAULT 48 CHECK (speed BETWEEN 16 AND 96)
);

ALTER VIEW world.scene_objects RENAME TO ground_props;
REVOKE SELECT ON world.ground_props FROM abaddon_player;
CREATE VIEW world.scene_objects AS
SELECT * FROM world.ground_props
UNION ALL
SELECT 'npcs', id, 'npc', x, y, 32, 40, 21,
       name, false, NULL, 'inspect-npc', jsonb_build_object(
           'job', job, 'avatar', avatar, 'behavior', behavior,
           'wanderRadius', wander_radius, 'speed', speed
       )
FROM world.npcs;

GRANT SELECT ON world.scene_objects TO abaddon_player;
GRANT SELECT, INSERT, DELETE ON world.npcs TO abaddon_player;
GRANT UPDATE (name, job, x, y, avatar, behavior, wander_radius, speed)
    ON world.npcs TO abaddon_player;
