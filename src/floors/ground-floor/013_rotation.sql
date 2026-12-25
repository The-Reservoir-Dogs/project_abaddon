ALTER TABLE world.objects ADD COLUMN rotation integer NOT NULL DEFAULT 0 CHECK (rotation BETWEEN 0 AND 359);
CREATE OR REPLACE VIEW world.ground_props AS
SELECT 'objects'::text AS source, object.id, object.kind, object.x, object.y,
       object.width, object.height, object.layer, object.label, object.solid,
       object.asset_key AS "assetKey", object.cta_key AS "ctaKey",
       CASE WHEN server.server_id IS NULL AND object.rotation = 0 THEN NULL ELSE
           jsonb_strip_nulls(jsonb_build_object(
               'temperatureC', server.temperature_c, 'workload', server.workload,
               'aisle', server.aisle,
               'powerState', CASE WHEN server.server_id IS NULL THEN NULL WHEN power.has_power THEN 'on' ELSE 'off' END,
               'rotation', NULLIF(object.rotation, 0)
           )) END AS attrs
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

GRANT UPDATE (rotation) ON world.objects TO abaddon_player;
UPDATE world.objects AS object SET (width, height, rotation) = (100, 30, layout.rotation)
FROM (VALUES ('ring-table-nw', 315), ('ring-table-ne', 45), ('ring-table-sw', 225), ('ring-table-se', 135)) AS layout(id, rotation)
WHERE object.id = layout.id;
