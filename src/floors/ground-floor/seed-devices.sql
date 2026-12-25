INSERT INTO ground_floor.pdus (pdu_id, label, power_state) VALUES
('pdu-g0', 'Ground Floor PDU', 'on')
ON CONFLICT DO NOTHING;

INSERT INTO ground_floor.sectors (sector_id, pdu_id, name, power_state) VALUES
('sector-ops', 'pdu-g0', 'Operations Hall', 'on'),
('sector-server', 'pdu-g0', 'Server Bay', 'on'),
('sector-service', 'pdu-g0', 'Service Wing', 'on')
ON CONFLICT DO NOTHING;

INSERT INTO ground_floor.devices (device_id, label, device_type, sector_id, power_state) VALUES
('server-01', 'Database Server', 'server', 'sector-server', 'on'),
('rack-01', 'Server Rack A1', 'server', 'sector-server', 'on'),
('rack-02', 'Server Rack A2', 'server', 'sector-server', 'on'),
('rack-03', 'Server Rack A3', 'server', 'sector-server', 'on'),
('rack-04', 'Server Rack B1', 'server', 'sector-server', 'on'),
('rack-05', 'Server Rack B2', 'server', 'sector-server', 'on'),
('rack-06', 'Server Rack B3', 'server', 'sector-server', 'on'),
('desk-01', 'Intake Desk', 'desktop', 'sector-ops', 'on'),
('desk-02', 'Dispatch Desk', 'desktop', 'sector-ops', 'on'),
('desk-03', 'Operations Desk', 'desktop', 'sector-ops', 'on'),
('desk-04', 'Service Desk', 'desktop', 'sector-ops', 'on'),
('desk-05', 'Records Desk', 'desktop', 'sector-ops', 'on'),
('desk-06', 'Facilities Desk', 'desktop', 'sector-ops', 'on')
ON CONFLICT DO NOTHING;

INSERT INTO ground_floor.servers (server_id, aisle, temperature_c, workload) VALUES
('server-01', 'cold', 24, 35),
('rack-01', 'cold', 22, 40),
('rack-02', 'cold', 27, 55),
('rack-03', 'hot', 36, 70),
('rack-04', 'cold', 23, 30),
('rack-05', 'hot', 31, 60),
('rack-06', 'hot', 41, 80)
ON CONFLICT DO NOTHING;

INSERT INTO ground_floor.missions (mission_id, title, mission_type, parent_mission_id) VALUES
('shift-ops', 'Ground Floor Operations Shift', 'main', NULL),
('intake-queue', 'Process the intake queue', 'sub', 'shift-ops'),
('dispatch-routes', 'Dispatch chip update routes', 'sub', 'shift-ops'),
('uptime-report', 'File the uptime report', 'sub', 'shift-ops'),
('service-tickets', 'Close service tickets', 'sub', 'shift-ops'),
('records-audit', 'Audit identity records', 'sub', 'shift-ops'),
('facility-checks', 'Run facility checks', 'sub', 'shift-ops')
ON CONFLICT DO NOTHING;
