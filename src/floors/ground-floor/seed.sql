INSERT INTO world.objects (id, kind, label, x, y, width, height, layer, solid, asset_key, cta_key) VALUES
('player', 'player', 'Player', 456, 310, 32, 40, 20, false, 'player', NULL),
('server-01', 'terminal', 'Database Server', 156, 328, 86, 56, 10, true, 'server', 'open-db-editor'),
('rack-01', 'prop', 'Server Rack', 85, 119, 50, 66, 10, true, 'server-rack', NULL),
('rack-02', 'prop', 'Server Rack', 175, 119, 50, 66, 10, true, 'server-rack', NULL),
('rack-03', 'prop', 'Server Rack', 265, 119, 50, 66, 10, true, 'server-rack', NULL),
('rack-04', 'prop', 'Server Rack', 85, 235, 50, 66, 10, true, 'server-rack', NULL),
('rack-05', 'prop', 'Server Rack', 175, 235, 50, 66, 10, true, 'server-rack', NULL),
('rack-06', 'prop', 'Server Rack', 265, 235, 50, 66, 10, true, 'server-rack', NULL),
('chair-01', 'prop', 'Desk Chair', 496, 287, 25, 27, 10, true, 'chair', NULL),
('chair-02', 'prop', 'Desk Chair', 648, 287, 25, 27, 10, true, 'chair', NULL),
('chair-03', 'prop', 'Desk Chair', 800, 287, 25, 27, 10, true, 'chair', NULL),
('chair-04', 'prop', 'Desk Chair', 496, 529, 25, 27, 10, true, 'chair', NULL),
('chair-05', 'prop', 'Desk Chair', 648, 529, 25, 27, 10, true, 'chair', NULL),
('chair-06', 'prop', 'Desk Chair', 800, 529, 25, 27, 10, true, 'chair', NULL),
('plant-01', 'prop', 'Planter', 392, 50, 41, 55, 10, true, 'plant', NULL),
('plant-02', 'prop', 'Planter', 864, 50, 41, 55, 10, true, 'plant', NULL),
('plant-03', 'prop', 'Planter', 60, 436, 41, 55, 10, true, 'plant', NULL),
('plant-04', 'prop', 'Planter', 328, 434, 41, 55, 10, true, 'plant', NULL),
('plant-05', 'prop', 'Planter', 312, 684, 41, 55, 10, true, 'plant', NULL),
('plant-06', 'prop', 'Planter', 1188, 348, 41, 55, 10, true, 'plant', NULL),
('plant-07', 'prop', 'Planter', 948, 691, 41, 55, 10, true, 'plant', NULL),
('meeting-chair-01', 'prop', 'Meeting Chair', 1028, 534, 25, 27, 10, true, 'chair', NULL),
('meeting-chair-02', 'prop', 'Meeting Chair', 1114, 534, 25, 27, 10, true, 'chair', NULL),
('meeting-chair-03', 'prop', 'Meeting Chair', 1028, 682, 25, 27, 10, true, 'chair', NULL),
('meeting-chair-04', 'prop', 'Meeting Chair', 1114, 682, 25, 27, 10, true, 'chair', NULL),
('sofa-01', 'prop', 'Break Room Sofa', 93, 528, 122, 47, 10, true, 'sofa', NULL),
('coffee-table', 'prop', 'Coffee Table', 135, 615, 94, 57, 10, true, 'coffee-table', 'inspect-prop'),
('stool-01', 'prop', 'Break Room Stool', 82, 650, 25, 27, 10, true, 'stool', NULL),
('stool-02', 'prop', 'Break Room Stool', 262, 627, 26, 28, 10, true, 'stool', NULL),
('table-01', 'prop', 'Meeting Table', 1030, 582, 115, 86, 10, true, 'meeting-table', NULL),
('board-01', 'sign', 'Meeting in Progress', 1000, 392, 140, 33, 10, false, 'board', 'inspect-prop');

INSERT INTO ground_floor.elevators
    (elevator_id, label, x, y, width, height, layer, solid, cta_key, door_state, current_floor)
VALUES
    ('lift-01', 'Ground Floor Lift', 964, 91, 100, 123, 10, true, 'operate-lift', 'open', 0),
    ('lift-02', 'Other Lift', 1108, 91, 100, 123, 10, true, NULL, 'closed', 3);
