INSERT INTO ground_floor.pdus (pdu_id, label, power_state) VALUES
('pdu1', 'Ground Floor PDU', 'on');

INSERT INTO ground_floor.sectors (sector_id, pdu_id, name, power_state) VALUES
('sector1', 'pdu1', 'Operations Hall', 'on'),
('sector2', 'pdu1', 'Server Bay', 'on'),
('sector3', 'pdu1', 'Service Wing', 'on');

INSERT INTO ground_floor.devices (device_id, label, device_type, sector_id, power_state) VALUES
('desk1', 'Intake Desk', 'desktop', 'sector1', 'on'),
('desk2', 'Dispatch Desk', 'desktop', 'sector1', 'on'),
('desk3', 'Operations Desk', 'desktop', 'sector1', 'on'),
('desk4', 'Service Desk', 'desktop', 'sector1', 'on'),
('desk5', 'Records Desk', 'desktop', 'sector1', 'on'),
('desk6', 'Facilities Desk', 'desktop', 'sector1', 'on'),
('rack1', 'Server Rack A1', 'server', 'sector2', 'on'),
('rack2', 'Server Rack A2', 'server', 'sector2', 'on'),
('rack3', 'Server Rack A3', 'server', 'sector2', 'on'),
('rack4', 'Server Rack B1', 'server', 'sector2', 'on'),
('rack5', 'Server Rack B2', 'server', 'sector2', 'on'),
('rack6', 'Server Rack B3', 'server', 'sector2', 'on'),
('server1', 'Database Server', 'server', 'sector2', 'on');

INSERT INTO ground_floor.servers (server_id, aisle, temperature_c, workload) VALUES
('rack1', 'cold', 22, 40),
('rack2', 'cold', 27, 55),
('rack3', 'hot', 36, 70),
('rack4', 'cold', 23, 30),
('rack5', 'hot', 31, 60),
('rack6', 'hot', 41, 80),
('server1', 'cold', 24, 35);

INSERT INTO ground_floor.missions (mission_id, title, mission_type, parent_mission_id) VALUES
('shift-ops', 'Ground Floor Operations Shift', 'main', NULL),
('dispatch-routes', 'Dispatch chip update routes', 'sub', 'shift-ops'),
('facility-checks', 'Run facility checks', 'sub', 'shift-ops'),
('intake-queue', 'Process the intake queue', 'sub', 'shift-ops'),
('records-audit', 'Audit identity records', 'sub', 'shift-ops'),
('service-tickets', 'Close service tickets', 'sub', 'shift-ops'),
('uptime-report', 'File the uptime report', 'sub', 'shift-ops');

INSERT INTO ground_floor.elevators (elevator_id, label, solid, cta_key, door_state, current_floor) VALUES
('lift1', 'Other Lift', true, 'operate-lift', 'open', 0);

INSERT INTO ground_floor.elevator_placements (elevator_id, x, y, width, height, layer) VALUES
('lift1', 1240, 184, 152, 128, 10);

INSERT INTO ground_floor.props (prop_id, kind, label, solid, asset_key, cta_key) VALUES
('board1', 'prop', 'Meeting in Progress', true, 'wall-light-panel', 'inspect-prop'),
('player', 'player', 'Player', false, 'player', NULL),
('rack1', 'prop', 'Server Rack', true, 'server-rack', NULL),
('rack2', 'prop', 'Server Rack', true, 'server-rack', NULL),
('rack3', 'prop', 'Server Rack', true, 'server-rack', NULL),
('rack4', 'prop', 'Server Rack', true, 'server-rack', NULL),
('rack5', 'prop', 'Server Rack', true, 'server-rack', NULL),
('rack6', 'prop', 'Server Rack', true, 'server-rack', NULL),
('server1', 'terminal', 'Database Server', true, 'server', 'open-db-editor');

INSERT INTO ground_floor.prop_placements (prop_id, x, y, width, height, layer) VALUES
('board1', 880, 200, 140, 16, 10),
('player', 144, 536, 32, 40, 20),
('rack1', 540, 880, 50, 66, 10),
('rack2', 540, 956, 50, 66, 10),
('rack3', 540, 1032, 50, 66, 10),
('rack4', 840, 880, 50, 66, 10),
('rack5', 840, 956, 50, 66, 10),
('rack6', 840, 1032, 50, 66, 10),
('server1', 48, 700, 86, 56, 10);

INSERT INTO ground_floor.staff (staff_id, name, job, avatar, behavior, wander_radius, speed) VALUES
('npc1', 'Jules', 'Service Operator', 'teal', 'wander', 120, 41),
('npc2', 'Ivo', 'Facilities Attendant', 'violet', 'wander', 150, 42),
('npc3', 'Nora', 'Dispatch Operator', 'teal', 'wander', 110, 45),
('npc4', 'Rowan', 'Records Clerk', 'amber', 'wander', 96, 48),
('npc5', 'Mina', 'Operations Operator', 'violet', 'wander', 115, 38);

INSERT INTO ground_floor.staff_placements (staff_id, x, y) VALUES
('npc1', 240, 250),
('npc2', 1320, 880),
('npc3', 120, 604),
('npc4', 640, 240),
('npc5', 300, 540);
