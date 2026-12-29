CREATE TABLE ground_floor.mains (
    mains_id text PRIMARY KEY DEFAULT world.next_id('mains', 'ground_floor.mains', 'mains_id')
        CHECK (length(mains_id) BETWEEN 1 AND 80),
    state text NOT NULL DEFAULT 'live' CHECK (state IN ('live', 'cut'))
);
CREATE UNIQUE INDEX one_mains_per_floor ON ground_floor.mains ((true));

CREATE TABLE ground_floor.power_backups (
    backup_id text PRIMARY KEY DEFAULT world.next_id('backup', 'ground_floor.power_backups', 'backup_id')
        CHECK (length(backup_id) BETWEEN 1 AND 80),
    mains_id text NOT NULL UNIQUE REFERENCES ground_floor.mains (mains_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    state text NOT NULL DEFAULT 'standby' CHECK (state IN ('standby', 'running', 'fault')),
    fuel_percent integer NOT NULL DEFAULT 100 CHECK (fuel_percent BETWEEN 0 AND 100),
    CHECK (fuel_percent > 0 OR state = 'fault')
);

CREATE TABLE ground_floor.cooling_units (
    unit_id text PRIMARY KEY REFERENCES ground_floor.devices (device_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    fan_rpm integer NOT NULL DEFAULT 1200 CHECK (fan_rpm BETWEEN 0 AND 3000)
);

CREATE TABLE ground_floor.cameras (
    camera_id text PRIMARY KEY REFERENCES ground_floor.devices (device_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    angle integer NOT NULL DEFAULT 0 CHECK (angle BETWEEN 0 AND 359)
);

CREATE TABLE ground_floor.alarms (
    alarm_id text PRIMARY KEY DEFAULT world.next_id('alarm', 'ground_floor.alarms', 'alarm_id')
        CHECK (length(alarm_id) BETWEEN 1 AND 80),
    label text NOT NULL CHECK (length(label) BETWEEN 1 AND 80),
    trigger_type text NOT NULL CHECK (trigger_type IN (
        'gate-open', 'chip-disconnect', 'camera-lost', 'overheat', 'power-loss'
    )),
    device_id text REFERENCES ground_floor.devices (device_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    sector_id text REFERENCES ground_floor.sectors (sector_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    status text NOT NULL DEFAULT 'normal' CHECK (status IN ('normal', 'triggered')),
    last_triggered_at timestamptz,
    CHECK (
        (trigger_type IN ('camera-lost', 'overheat') AND device_id IS NOT NULL AND sector_id IS NULL)
        OR (trigger_type = 'power-loss' AND sector_id IS NOT NULL AND device_id IS NULL)
        OR (trigger_type IN ('gate-open', 'chip-disconnect') AND device_id IS NULL AND sector_id IS NULL)
    )
);

CREATE TABLE ground_floor.backup_placements (
    backup_id text PRIMARY KEY REFERENCES ground_floor.power_backups (backup_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    x integer NOT NULL CHECK (x BETWEEN -32768 AND 32767),
    y integer NOT NULL CHECK (y BETWEEN -32768 AND 32767),
    width integer NOT NULL CHECK (width BETWEEN 1 AND 4096),
    height integer NOT NULL CHECK (height BETWEEN 1 AND 4096),
    layer integer NOT NULL DEFAULT 10 CHECK (layer BETWEEN -128 AND 127)
);

CREATE TABLE ground_floor.pdu_placements (
    pdu_id text PRIMARY KEY REFERENCES ground_floor.pdus (pdu_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    x integer NOT NULL CHECK (x BETWEEN -32768 AND 32767),
    y integer NOT NULL CHECK (y BETWEEN -32768 AND 32767),
    width integer NOT NULL CHECK (width BETWEEN 1 AND 4096),
    height integer NOT NULL CHECK (height BETWEEN 1 AND 4096),
    layer integer NOT NULL DEFAULT 10 CHECK (layer BETWEEN -128 AND 127)
);

CREATE TABLE ground_floor.cooling_placements (
    unit_id text PRIMARY KEY REFERENCES ground_floor.cooling_units (unit_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    x integer NOT NULL CHECK (x BETWEEN -32768 AND 32767),
    y integer NOT NULL CHECK (y BETWEEN -32768 AND 32767),
    width integer NOT NULL CHECK (width BETWEEN 1 AND 4096),
    height integer NOT NULL CHECK (height BETWEEN 1 AND 4096),
    layer integer NOT NULL DEFAULT 10 CHECK (layer BETWEEN -128 AND 127)
);

CREATE TABLE ground_floor.camera_placements (
    camera_id text PRIMARY KEY REFERENCES ground_floor.cameras (camera_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    x integer NOT NULL CHECK (x BETWEEN -32768 AND 32767),
    y integer NOT NULL CHECK (y BETWEEN -32768 AND 32767),
    width integer NOT NULL CHECK (width BETWEEN 1 AND 4096),
    height integer NOT NULL CHECK (height BETWEEN 1 AND 4096),
    layer integer NOT NULL DEFAULT 10 CHECK (layer BETWEEN -128 AND 127),
    rotation integer NOT NULL DEFAULT 0 CHECK (rotation BETWEEN 0 AND 359)
);

CREATE TABLE ground_floor.alarm_placements (
    alarm_id text PRIMARY KEY REFERENCES ground_floor.alarms (alarm_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
    x integer NOT NULL CHECK (x BETWEEN -32768 AND 32767),
    y integer NOT NULL CHECK (y BETWEEN -32768 AND 32767),
    width integer NOT NULL CHECK (width BETWEEN 1 AND 4096),
    height integer NOT NULL CHECK (height BETWEEN 1 AND 4096),
    layer integer NOT NULL DEFAULT 10 CHECK (layer BETWEEN -128 AND 127),
    rotation integer NOT NULL DEFAULT 0 CHECK (rotation BETWEEN 0 AND 359)
);

CREATE VIEW ground_floor.pdu_power AS
SELECT pdu.pdu_id,
       pdu.power_state = 'on' AND NOT EXISTS (
           SELECT 1 FROM ground_floor.mains AS mains
           WHERE mains.state = 'cut' AND NOT EXISTS (
               SELECT 1 FROM ground_floor.power_backups AS backup
               WHERE backup.mains_id = mains.mains_id AND backup.state = 'running'
           )
       ) AS has_power
FROM ground_floor.pdus AS pdu;

CREATE VIEW ground_floor.sector_power AS
SELECT sector.sector_id, sector.power_state = 'on' AND pdu.has_power AS has_power
FROM ground_floor.sectors AS sector
JOIN ground_floor.pdu_power AS pdu USING (pdu_id);

CREATE OR REPLACE VIEW ground_floor.device_power AS
SELECT device.device_id, device.label,
       device.power_state = 'on' AND sector.has_power AS has_power
FROM ground_floor.devices AS device
JOIN ground_floor.sector_power AS sector USING (sector_id);

CREATE VIEW ground_floor.server_temperature AS
SELECT server.server_id,
       least(90, server.temperature_c + CASE
           WHEN NOT power.has_power THEN 0
           WHEN cooling.rpm = 0 THEN 20
           WHEN cooling.rpm < 800 THEN 10
           ELSE 0
       END) AS temperature_c
FROM ground_floor.servers AS server
JOIN ground_floor.devices AS device ON device.device_id = server.server_id
JOIN ground_floor.device_power AS power ON power.device_id = server.server_id
CROSS JOIN LATERAL (
    SELECT coalesce(max(unit.fan_rpm), 0) AS rpm
    FROM ground_floor.cooling_units AS unit
    JOIN ground_floor.devices AS peer ON peer.device_id = unit.unit_id
    JOIN ground_floor.device_power AS supply ON supply.device_id = unit.unit_id
    WHERE peer.sector_id = device.sector_id AND supply.has_power
) AS cooling;

CREATE FUNCTION ground_floor.follow_mains() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.state <> 'fault' THEN
        NEW.state := CASE WHEN EXISTS (
            SELECT 1 FROM ground_floor.mains WHERE mains_id = NEW.mains_id AND state = 'cut'
        ) THEN 'running' ELSE 'standby' END;
    END IF;
    RETURN NEW;
END
$$;
CREATE TRIGGER follow_mains BEFORE INSERT OR UPDATE ON ground_floor.power_backups
    FOR EACH ROW EXECUTE FUNCTION ground_floor.follow_mains();

CREATE FUNCTION ground_floor.switch_backup() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
    UPDATE ground_floor.power_backups SET state = state WHERE mains_id = NEW.mains_id;
    RETURN NULL;
END
$$;
CREATE TRIGGER switch_backup AFTER UPDATE ON ground_floor.mains
    FOR EACH ROW EXECUTE FUNCTION ground_floor.switch_backup();

CREATE VIEW ground_floor.alarm_causes AS
SELECT alarm.alarm_id
FROM ground_floor.alarms AS alarm
LEFT JOIN ground_floor.device_power AS device USING (device_id)
LEFT JOIN ground_floor.sector_power AS sector USING (sector_id)
LEFT JOIN ground_floor.server_temperature AS server ON server.server_id = alarm.device_id
WHERE CASE alarm.trigger_type
    WHEN 'camera-lost' THEN NOT device.has_power
    WHEN 'power-loss' THEN NOT sector.has_power
    WHEN 'overheat' THEN server.temperature_c >= 45
    ELSE false
END;

CREATE FUNCTION ground_floor.sound_alarms() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
    setting text := 'abaddon.causes_before_' || TG_TABLE_NAME;
    active text[] := ARRAY(SELECT alarm_id FROM ground_floor.alarm_causes);
BEGIN
    IF TG_WHEN = 'BEFORE' THEN
        PERFORM set_config(setting, active::text, true);
    ELSE
        UPDATE ground_floor.alarms SET status = 'triggered', last_triggered_at = now()
        WHERE alarm_id = ANY (active)
            AND alarm_id <> ALL (current_setting(setting)::text[]);
    END IF;
    RETURN NULL;
END
$$;

DO $$
DECLARE
    source text;
BEGIN
    FOREACH source IN ARRAY ARRAY[
        'mains', 'power_backups', 'pdus', 'sectors', 'devices', 'servers', 'cooling_units'
    ] LOOP
        EXECUTE format('CREATE TRIGGER causes_before BEFORE INSERT OR UPDATE OR DELETE ON ground_floor.%I
            FOR EACH STATEMENT EXECUTE FUNCTION ground_floor.sound_alarms()', source);
        EXECUTE format('CREATE TRIGGER causes_after AFTER INSERT OR UPDATE OR DELETE ON ground_floor.%I
            FOR EACH STATEMENT EXECUTE FUNCTION ground_floor.sound_alarms()', source);
    END LOOP;
END
$$;

CREATE FUNCTION ground_floor.guard_alarm() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF current_user = 'abaddon_player' AND NEW.status = 'triggered'
        AND (TG_OP = 'INSERT' OR OLD.status = 'normal') THEN
        RAISE EXCEPTION 'Alarms are set off by the floor. You can only reset them to normal.';
    END IF;
    RETURN NEW;
END
$$;
CREATE TRIGGER guard_alarm BEFORE INSERT OR UPDATE ON ground_floor.alarms
    FOR EACH ROW EXECUTE FUNCTION ground_floor.guard_alarm();

CREATE OR REPLACE VIEW world.ground_props AS
SELECT 'props'::text AS source, prop.prop_id AS id, prop.kind, placement.x, placement.y,
       placement.width, placement.height, placement.layer, prop.label, prop.solid,
       prop.asset_key AS "assetKey", prop.cta_key AS "ctaKey",
       CASE WHEN server.server_id IS NULL AND placement.rotation = 0 THEN NULL ELSE
           jsonb_strip_nulls(jsonb_build_object(
               'temperatureC', heat.temperature_c, 'workload', server.workload,
               'aisle', server.aisle,
               'powerState', CASE WHEN server.server_id IS NULL THEN NULL WHEN power.has_power THEN 'on' ELSE 'off' END,
               'rotation', NULLIF(placement.rotation, 0)
           )) END AS attrs
FROM ground_floor.props AS prop
JOIN ground_floor.prop_placements AS placement USING (prop_id)
LEFT JOIN ground_floor.servers AS server ON server.server_id = prop.prop_id
LEFT JOIN ground_floor.server_temperature AS heat ON heat.server_id = prop.prop_id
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
JOIN ground_floor.elevator_placements AS placement USING (elevator_id)
UNION ALL
SELECT 'cooling_units', unit.unit_id, 'prop', placement.x, placement.y,
       placement.width, placement.height, placement.layer,
       power.label, true, 'cooling-unit', NULL,
       jsonb_build_object('fanRpm', unit.fan_rpm,
           'powerState', CASE WHEN power.has_power THEN 'on' ELSE 'off' END)
FROM ground_floor.cooling_units AS unit
JOIN ground_floor.cooling_placements AS placement USING (unit_id)
JOIN ground_floor.device_power AS power ON power.device_id = unit.unit_id
UNION ALL
SELECT 'power_backups', backup.backup_id, 'prop', placement.x, placement.y,
       placement.width, placement.height, placement.layer,
       'Backup Generator', true, 'generator', NULL,
       jsonb_build_object('state', backup.state)
FROM ground_floor.power_backups AS backup
JOIN ground_floor.backup_placements AS placement USING (backup_id)
UNION ALL
SELECT 'pdus', pdu.pdu_id, 'prop', placement.x, placement.y,
       placement.width, placement.height, placement.layer,
       pdu.label, true, 'power-distribution-unit', NULL,
       jsonb_build_object('powerState', CASE WHEN power.has_power THEN 'on' ELSE 'off' END)
FROM ground_floor.pdus AS pdu
JOIN ground_floor.pdu_placements AS placement USING (pdu_id)
JOIN ground_floor.pdu_power AS power USING (pdu_id)
UNION ALL
SELECT 'cameras', camera.camera_id, 'prop', placement.x, placement.y,
       placement.width, placement.height, placement.layer,
       power.label, false, 'surveillance-camera', NULL,
       jsonb_build_object('angle', camera.angle, 'rotation', placement.rotation,
           'powerState', CASE WHEN power.has_power THEN 'on' ELSE 'off' END)
FROM ground_floor.cameras AS camera
JOIN ground_floor.camera_placements AS placement USING (camera_id)
JOIN ground_floor.device_power AS power ON power.device_id = camera.camera_id
UNION ALL
SELECT 'alarms', alarm.alarm_id, 'prop', placement.x, placement.y,
       placement.width, placement.height, placement.layer,
       alarm.label, false, 'alarm', NULL,
       jsonb_build_object('status', alarm.status, 'rotation', placement.rotation)
FROM ground_floor.alarms AS alarm
JOIN ground_floor.alarm_placements AS placement USING (alarm_id);

GRANT SELECT ON ground_floor.server_temperature TO abaddon_player;
GRANT SELECT, INSERT, DELETE ON ground_floor.mains, ground_floor.power_backups,
    ground_floor.cooling_units, ground_floor.cameras, ground_floor.alarms,
    ground_floor.backup_placements, ground_floor.pdu_placements, ground_floor.cooling_placements,
    ground_floor.camera_placements, ground_floor.alarm_placements TO abaddon_player;
GRANT UPDATE (state) ON ground_floor.mains TO abaddon_player;
GRANT UPDATE (state, fuel_percent) ON ground_floor.power_backups TO abaddon_player;
GRANT UPDATE (fan_rpm) ON ground_floor.cooling_units TO abaddon_player;
GRANT UPDATE (angle) ON ground_floor.cameras TO abaddon_player;
GRANT UPDATE (label, status) ON ground_floor.alarms TO abaddon_player;
GRANT UPDATE (x, y, width, height, layer) ON ground_floor.backup_placements,
    ground_floor.pdu_placements, ground_floor.cooling_placements TO abaddon_player;
GRANT UPDATE (x, y, width, height, layer, rotation) ON ground_floor.camera_placements,
    ground_floor.alarm_placements TO abaddon_player;

CREATE FUNCTION ground_floor.is_clear(left_x integer, top_y integer, wide integer, deep integer)
RETURNS boolean LANGUAGE sql STABLE AS $$
    SELECT NOT EXISTS (
        SELECT 1 FROM world.scene_objects
        WHERE (solid OR kind = 'player')
            AND x < left_x + wide AND x + width > left_x
            AND y < top_y + deep AND y + height > top_y
    )
$$;

UPDATE ground_floor.elevator_placements SET x = 1266, y = 184, height = 72
WHERE elevator_id = 'lift1' AND x = 1288 AND y = 680 AND width = 100 AND height = 123
    AND ground_floor.is_clear(1266, 184, 100, 72);
