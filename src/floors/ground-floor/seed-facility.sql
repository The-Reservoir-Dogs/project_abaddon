INSERT INTO ground_floor.mains (mains_id) VALUES ('mains1');
INSERT INTO ground_floor.power_backups (backup_id, mains_id) VALUES ('backup1', 'mains1');
INSERT INTO ground_floor.backup_placements (backup_id, x, y, width, height)
SELECT 'backup1', 1050, 870, 110, 70 WHERE ground_floor.is_clear(1050, 870, 110, 70);

INSERT INTO ground_floor.pdu_placements (pdu_id, x, y, width, height)
SELECT pdu.pdu_id, 560, 736, 64, 44
FROM ground_floor.pdus AS pdu
LEFT JOIN ground_floor.sectors AS sector USING (pdu_id)
WHERE ground_floor.is_clear(560, 736, 64, 44)
GROUP BY pdu.pdu_id
ORDER BY count(sector.sector_id) DESC, pdu.pdu_id
LIMIT 1;

DO $$
DECLARE
    spot record;
    new_id text;
BEGIN
    FOR spot IN
        SELECT * FROM (VALUES
            (1, 'Operations Camera', 'sector1', 225, 456, 356, 270),
            (2, 'Server Room Camera', 'sector2', 0, 704, 1086, 0),
            (3, 'Generator Hall Camera', 'sector3', 315, 1200, 924, 270),
            (4, 'Corridor Camera', 'sector3', 90, 496, 420, 90)
        ) AS camera (position, label, sector_id, angle, x, y, rotation)
        JOIN ground_floor.sectors USING (sector_id)
        ORDER BY position
    LOOP
        new_id := world.next_id('cam', 'ground_floor.devices', 'device_id');
        INSERT INTO ground_floor.devices (device_id, label, device_type, sector_id)
        VALUES (new_id, spot.label, 'camera', spot.sector_id);
        INSERT INTO ground_floor.cameras (camera_id, angle) VALUES (new_id, spot.angle);
        INSERT INTO ground_floor.camera_placements (camera_id, x, y, width, height, rotation)
        VALUES (new_id, spot.x, spot.y, 16, 16, spot.rotation);
        IF spot.position = 1 THEN
            INSERT INTO ground_floor.alarms (alarm_id, label, trigger_type, device_id)
            VALUES ('alarm1', 'Camera Alarm', 'camera-lost', new_id);
        END IF;
    END LOOP;

    IF EXISTS (SELECT 1 FROM ground_floor.sectors WHERE sector_id = 'sector2') THEN
        new_id := world.next_id('cool', 'ground_floor.devices', 'device_id');
        INSERT INTO ground_floor.devices (device_id, label, device_type, sector_id)
        VALUES (new_id, 'Server Room Cooling', 'cooling', 'sector2');
        INSERT INTO ground_floor.cooling_units (unit_id) VALUES (new_id);
        INSERT INTO ground_floor.cooling_placements (unit_id, x, y, width, height)
        SELECT new_id, 604, 1044, 90, 58 WHERE ground_floor.is_clear(604, 1044, 90, 58);
    END IF;
END
$$;

INSERT INTO ground_floor.alarms (alarm_id, label, trigger_type, device_id)
SELECT 'alarm2', 'Overheat Alarm', 'overheat', server_id
FROM ground_floor.servers WHERE server_id = 'rack6';
INSERT INTO ground_floor.alarms (alarm_id, label, trigger_type, sector_id)
SELECT 'alarm3', 'Power Alarm', 'power-loss', sector_id
FROM ground_floor.sectors WHERE sector_id = 'sector3';
INSERT INTO ground_floor.alarm_placements (alarm_id, x, y, width, height, rotation)
SELECT alarm_id, spot.x, spot.y, 32, 16, 180 FROM ground_floor.alarms
JOIN (VALUES ('alarm1', 360, 344), ('alarm2', 600, 816), ('alarm3', 1160, 680)) AS spot (alarm_id, x, y)
    USING (alarm_id);
