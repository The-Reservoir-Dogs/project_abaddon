ALTER TABLE ground_floor.desktops
    ADD COLUMN mission_id text REFERENCES ground_floor.missions (mission_id) ON DELETE SET NULL;

UPDATE ground_floor.desktops AS desktop SET mission_id = assignment.mission_id
FROM (VALUES
    ('desk-01', 'intake-queue'), ('desk-02', 'dispatch-routes'), ('desk-03', 'uptime-report'),
    ('desk-04', 'service-tickets'), ('desk-05', 'records-audit'), ('desk-06', 'facility-checks')
) AS assignment (desktop_id, mission_id)
WHERE desktop.desktop_id = assignment.desktop_id;

INSERT INTO ground_floor.devices (device_id, label, device_type, sector_id)
SELECT desktop_id, label, 'desktop', 'sector-ops' FROM ground_floor.desktops
ON CONFLICT DO NOTHING;

ALTER TABLE ground_floor.desktops
    ADD FOREIGN KEY (desktop_id) REFERENCES ground_floor.devices (device_id)
        ON DELETE CASCADE ON UPDATE CASCADE;

CREATE OR REPLACE VIEW world.ground_props AS
SELECT 'objects'::text AS source, object.id, object.kind, object.x, object.y,
       object.width, object.height, object.layer, object.label, object.solid,
       object.asset_key AS "assetKey", object.cta_key AS "ctaKey",
       CASE WHEN server.server_id IS NULL THEN NULL ELSE jsonb_build_object(
           'temperatureC', server.temperature_c, 'workload', server.workload,
           'aisle', server.aisle,
           'powerState', CASE WHEN power.has_power THEN 'on' ELSE 'off' END
       ) END AS attrs
FROM world.objects AS object
LEFT JOIN ground_floor.servers AS server ON server.server_id = object.id
LEFT JOIN ground_floor.device_power AS power ON power.device_id = object.id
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

GRANT SELECT ON ground_floor.device_power TO abaddon_player;
GRANT SELECT, INSERT, UPDATE, DELETE ON ground_floor.pdus, ground_floor.sectors,
    ground_floor.devices, ground_floor.servers, ground_floor.missions TO abaddon_player;
GRANT UPDATE (mission_id) ON ground_floor.desktops TO abaddon_player;
