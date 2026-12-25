INSERT INTO world.objects (id, kind, x, y, width, height, layer, label, solid, asset_key, cta_key) VALUES
('player', 'player', 220, 580, 32, 40, 20, 'Player', false, 'player', NULL),
('server-01', 'terminal', 16, 850, 86, 56, 10, 'Database Server', true, 'server', 'open-db-editor'),
('board-01', 'prop', 944, 300, 140, 16, 10, 'Meeting in Progress', true, 'wall-light-panel', 'inspect-prop'),
('rack-01', 'prop', 16, 400, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL),
('rack-02', 'prop', 16, 480, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL),
('rack-03', 'prop', 16, 560, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL),
('rack-04', 'prop', 1040, 480, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL),
('rack-05', 'prop', 500, 760, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL),
('rack-06', 'prop', 500, 850, 50, 66, 10, 'Server Rack', true, 'server-rack', NULL);

INSERT INTO world.npcs (id, name, job, x, y, avatar, behavior, wander_radius, speed) VALUES
('elliot', 'Jules', 'Service Operator', 140, 170, 'teal', 'wander', 120, 41),
('ivo', 'Ivo', 'Facilities Attendant', 1340, 850, 'violet', 'wander', 150, 42),
('mara', 'Nora', 'Dispatch Operator', 376, 850, 'teal', 'wander', 110, 45),
('rowan', 'Rowan', 'Records Clerk', 790, 170, 'amber', 'wander', 96, 48),
('sana', 'Mina', 'Operations Operator', 376, 420, 'violet', 'wander', 115, 38);

INSERT INTO ground_floor.elevators (label, solid, cta_key, elevator_id, door_state, current_floor) VALUES
('Ground Floor Lift', true, 'operate-lift', 'lift-01', 'open', 0),
('Other Lift', true, NULL, 'lift-02', 'closed', 3);

INSERT INTO ground_floor.elevator_placements (elevator_id, x, y, width, height, layer) VALUES
('lift-01', 1290, 300, 100, 123, 10),
('lift-02', 1410, 300, 100, 123, 10);

INSERT INTO ground_floor.desktop_placements (desktop_id, x, y, width, height, layer) VALUES
('desk-01', 188, 470, 104, 83, 10),
('desk-02', 340, 330, 104, 83, 10),
('desk-03', 340, 760, 104, 83, 10),
('desk-04', 180, 150, 104, 83, 10),
('desk-05', 840, 150, 104, 83, 10),
('desk-06', 1380, 820, 104, 83, 10);

INSERT INTO world.objects (id, kind, x, y, width, height, layer, label, solid, asset_key, cta_key, rotation) VALUES
('ring-table-n', 'prop', 738, 826, 124, 30, 10, 'Command Table', true, 'command-table', NULL, 0),
('ring-table-s', 'prop', 738, 1096, 124, 30, 10, 'Command Table', true, 'command-table', NULL, 0),
('ring-table-w', 'prop', 650, 914, 30, 124, 10, 'Command Table', true, 'command-table', NULL, 0),
('ring-table-e', 'prop', 920, 914, 30, 124, 10, 'Command Table', true, 'command-table', NULL, 0),
('ring-table-nw', 'prop', 643, 865, 124, 30, 10, 'Command Table', true, 'command-table', NULL, 315),
('ring-table-ne', 'prop', 834, 865, 124, 30, 10, 'Command Table', true, 'command-table', NULL, 45),
('ring-table-sw', 'prop', 643, 1057, 124, 30, 10, 'Command Table', true, 'command-table', NULL, 225),
('ring-table-se', 'prop', 834, 1057, 124, 30, 10, 'Command Table', true, 'command-table', NULL, 135);
