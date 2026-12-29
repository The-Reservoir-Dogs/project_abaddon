INSERT INTO ground_floor.mains (mains_id) VALUES ('mains1');
INSERT INTO ground_floor.power_backups (backup_id, mains_id) VALUES ('backup1', 'mains1');
INSERT INTO ground_floor.backup_placements (backup_id, x, y, width, height) VALUES
('backup1', 1050, 870, 110, 70);

INSERT INTO ground_floor.pdu_placements (pdu_id, x, y, width, height)
SELECT pdu_id, 560, 736, 64, 44 FROM ground_floor.pdus WHERE pdu_id = 'pdu1';

INSERT INTO ground_floor.devices (device_id, label, device_type, sector_id)
SELECT device.* FROM (VALUES
    ('cam1', 'Operations Camera', 'camera', 'sector1'),
    ('cam2', 'Server Room Camera', 'camera', 'sector2'),
    ('cam3', 'Generator Hall Camera', 'camera', 'sector3'),
    ('cam4', 'Corridor Camera', 'camera', 'sector3'),
    ('cool1', 'Server Room Cooling', 'cooling', 'sector2')
) AS device (device_id, label, device_type, sector_id)
JOIN ground_floor.sectors USING (sector_id)
ON CONFLICT DO NOTHING;

INSERT INTO ground_floor.cooling_units (unit_id)
SELECT device_id FROM ground_floor.devices WHERE device_id = 'cool1' AND device_type = 'cooling';
INSERT INTO ground_floor.cooling_placements (unit_id, x, y, width, height)
SELECT unit_id, 604, 1044, 90, 58 FROM ground_floor.cooling_units;

INSERT INTO ground_floor.cameras (camera_id, angle)
SELECT device_id, camera.angle FROM ground_floor.devices
JOIN (VALUES ('cam1', 225), ('cam2', 0), ('cam3', 315), ('cam4', 90)) AS camera (device_id, angle)
    USING (device_id)
WHERE device_type = 'camera';
INSERT INTO ground_floor.camera_placements (camera_id, x, y, width, height, rotation)
SELECT camera_id, spot.x, spot.y, 16, 16, spot.rotation FROM ground_floor.cameras
JOIN (VALUES
    ('cam1', 456, 356, 270), ('cam2', 704, 1086, 0), ('cam3', 1200, 924, 270), ('cam4', 496, 420, 90)
) AS spot (camera_id, x, y, rotation) USING (camera_id);

INSERT INTO ground_floor.alarms (alarm_id, label, trigger_type, device_id)
SELECT alarm.* FROM (VALUES
    ('alarm1', 'Camera Alarm', 'camera-lost', 'cam1'),
    ('alarm2', 'Overheat Alarm', 'overheat', 'rack6')
) AS alarm (alarm_id, label, trigger_type, device_id)
JOIN ground_floor.devices USING (device_id);
INSERT INTO ground_floor.alarms (alarm_id, label, trigger_type, sector_id)
SELECT 'alarm3', 'Power Alarm', 'power-loss', sector_id
FROM ground_floor.sectors WHERE sector_id = 'sector3';
INSERT INTO ground_floor.alarm_placements (alarm_id, x, y, width, height, rotation)
SELECT alarm_id, spot.x, spot.y, 32, 16, 180 FROM ground_floor.alarms
JOIN (VALUES ('alarm1', 360, 344), ('alarm2', 600, 816), ('alarm3', 1160, 680)) AS spot (alarm_id, x, y)
    USING (alarm_id);
