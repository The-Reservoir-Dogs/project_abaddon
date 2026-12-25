INSERT INTO world.objects (id, kind, x, y, width, height, layer, label, solid, asset_key, cta_key) VALUES
('player', 'player', 296, 1000, 32, 40, 20, 'Player', false, 'player', NULL),
('server-01', 'terminal', 16, 1328, 86, 56, 10, 'Database Server', true, 'server', 'open-db-editor'),
('board-01', 'prop', 860, 784, 140, 16, 10, 'Meeting in Progress', true, 'wall-light-panel', 'inspect-prop'),
('rack-01', 'prop', 16, 600, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL),
('rack-02', 'prop', 16, 700, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL),
('rack-03', 'prop', 16, 800, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL),
('rack-04', 'prop', 1580, 790, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL),
('rack-05', 'prop', 784, 1260, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL),
('rack-06', 'prop', 784, 1360, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL);

INSERT INTO world.npcs (id, name, job, x, y, avatar, behavior, wander_radius, speed) VALUES
('elliot', 'Jules', 'Service Operator', 150, 400, 'teal', 'wander', 120, 41),
('ivo', 'Ivo', 'Facilities Attendant', 2000, 1300, 'violet', 'wander', 150, 42),
('mara', 'Nora', 'Dispatch Operator', 560, 1100, 'teal', 'wander', 110, 45),
('rowan', 'Rowan', 'Records Clerk', 1350, 440, 'amber', 'wander', 96, 48),
('sana', 'Mina', 'Operations Operator', 560, 1280, 'violet', 'wander', 115, 38);

INSERT INTO ground_floor.elevators (label, solid, cta_key, elevator_id, door_state, current_floor) VALUES
('Ground Floor Lift', true, 'operate-lift', 'lift-01', 'open', 0),
('Other Lift', true, NULL, 'lift-02', 'closed', 3);

INSERT INTO ground_floor.elevator_placements (elevator_id, x, y, width, height, layer) VALUES
('lift-01', 2040, 524, 100, 123, 10),
('lift-02', 2220, 524, 100, 123, 10);

INSERT INTO ground_floor.desktop_placements (desktop_id, x, y, width, height, layer) VALUES
('desk-01', 260, 900, 104, 83, 10),
('desk-02', 460, 900, 104, 83, 10),
('desk-03', 360, 1180, 104, 83, 10),
('desk-04', 300, 300, 104, 83, 10),
('desk-05', 1350, 300, 104, 83, 10),
('desk-06', 930, 300, 104, 83, 10);
