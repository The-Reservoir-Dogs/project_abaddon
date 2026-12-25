INSERT INTO world.objects (id, kind, x, y, width, height, layer, label, solid, asset_key, cta_key) VALUES
('player', 'player', 236, 720, 32, 40, 20, 'Player', false, 'player', NULL),
('server-01', 'terminal', 16, 880, 86, 56, 10, 'Database Server', true, 'server', 'open-db-editor'),
('board-01', 'prop', 944, 336, 140, 16, 10, 'Meeting in Progress', true, 'wall-light-panel', 'inspect-prop'),
('rack-01', 'prop', 16, 400, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL),
('rack-02', 'prop', 16, 480, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL),
('rack-03', 'prop', 16, 560, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL),
('rack-04', 'prop', 980, 580, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL),
('rack-05', 'prop', 496, 880, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL),
('rack-06', 'prop', 496, 980, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL);

INSERT INTO world.npcs (id, name, job, x, y, avatar, behavior, wander_radius, speed) VALUES
('elliot', 'Jules', 'Service Operator', 80, 200, 'teal', 'wander', 120, 41),
('ivo', 'Ivo', 'Facilities Attendant', 1300, 940, 'violet', 'wander', 150, 42),
('mara', 'Nora', 'Dispatch Operator', 120, 760, 'teal', 'wander', 110, 45),
('rowan', 'Rowan', 'Records Clerk', 790, 250, 'amber', 'wander', 96, 48),
('sana', 'Mina', 'Operations Operator', 420, 900, 'violet', 'wander', 115, 38);

INSERT INTO ground_floor.elevators (label, solid, cta_key, elevator_id, door_state, current_floor) VALUES
('Ground Floor Lift', true, 'operate-lift', 'lift-01', 'open', 0),
('Other Lift', true, NULL, 'lift-02', 'closed', 3);

INSERT INTO ground_floor.elevator_placements (elevator_id, x, y, width, height, layer) VALUES
('lift-01', 1290, 332, 100, 123, 10),
('lift-02', 1410, 332, 100, 123, 10);

INSERT INTO ground_floor.desktop_placements (desktop_id, x, y, width, height, layer) VALUES
('desk-01', 200, 620, 104, 83, 10),
('desk-02', 340, 470, 104, 83, 10),
('desk-03', 340, 760, 104, 83, 10),
('desk-04', 180, 200, 104, 83, 10),
('desk-05', 900, 220, 104, 83, 10),
('desk-06', 1120, 200, 104, 83, 10);
