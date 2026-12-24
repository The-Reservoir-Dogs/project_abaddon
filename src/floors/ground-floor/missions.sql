INSERT INTO missions (mission_id, floor_id, title, mission_type, parent_mission_id, sort_order) VALUES
('the-revelation', 'ground-floor', 'The Revelation', 'main', NULL, 0),
('desktop-message', 'ground-floor', 'Run the anonymous script', 'sub', 'the-revelation', 1),
('zolom-contact', 'ground-floor', 'Answer Zolom', 'sub', 'the-revelation', 2),
('find-server', 'ground-floor', 'Find the database server', 'sub', 'the-revelation', 3),
('inspect-database', 'ground-floor', 'Inspect the floor database', 'sub', 'the-revelation', 4),
('list-desktops', 'ground-floor', 'List every desktop', 'sub', 'the-revelation', 5),
('find-own-desktop', 'ground-floor', 'Find your desktop', 'sub', 'the-revelation', 6),
('list-tables', 'ground-floor', 'List the floor tables', 'sub', 'the-revelation', 7),
('inspect-elevators', 'ground-floor', 'Read the elevators table', 'sub', 'the-revelation', 8),
('operate-lift', 'ground-floor', 'Send the lift to Floor 1', 'sub', 'the-revelation', 9);

INSERT INTO dialogue (mission_id, sort_order, speaker, text) VALUES
('desktop-message', 1, 'Anonymous', 'Anonymous message: Run this script.'),
('zolom-contact', 1, 'Zolom', 'Hey, don’t panic. I hacked your system. Listen carefully. Apollyon controls the whole world through the chip you carry.'),
('zolom-contact', 2, 'Zolom', 'An update with a vulnerability freed me from my chip. Only you and I received it. I found you through this data centre’s external database, but I cannot reach any database inside.'),
('zolom-contact', 3, 'Zolom', 'Will you help me bring humanity back?'),
('find-server', 1, 'Zolom', 'Great! Let’s inspect the database in your place first. Can you find a server on this floor? Try the Server Operations room.'),
('inspect-database', 1, 'Zolom', 'This is the editor. It runs queries against the database, and the database speaks its own language called SQL. I can’t see this floor, so run this and show me what you’re connected to:'),
('list-desktops', 1, 'Zolom', 'Those are the tables and their columns. This one database manages the whole ground floor. Let’s list every desktop on the floor:'),
('find-own-desktop', 1, 'Zolom', 'That’s every desktop here. Let’s find just yours. A WHERE clause keeps only the rows that match. $1 is your name:'),
('list-tables', 1, 'Zolom', 'Nice. Let’s see what else this floor keeps track of. List its tables:'),
('inspect-elevators', 1, 'Zolom', 'There’s an elevators table! Write your own query this time. Read every column of every lift.'),
('operate-lift', 1, 'Zolom', 'One lift is here on the ground floor and the other is up on Floor 3. Walk to the ground floor lift and run the command I give you. I’ll explain UPDATE later.');

INSERT INTO checkpoints (mission_id, kind, action_label, suggested_sql, expected_sql, precondition_sql, requires_player_parameter, requires_lift_range) VALUES
('desktop-message', 'action', 'Run', NULL, NULL, NULL, false, false),
('zolom-contact', 'action', 'Help Zolom', NULL, NULL, NULL, false, false),
('find-server', 'state', NULL, NULL, NULL, NULL, false, false),
('inspect-database', 'result', NULL,
 'SELECT current_database() AS connected_database, table_name, column_name
FROM information_schema.columns
WHERE table_schema = ''ground_floor''',
 'SELECT current_database() AS connected_database, table_name, column_name
FROM information_schema.columns WHERE table_schema = ''ground_floor''',
 NULL, false, false),
('list-desktops', 'result', NULL,
 'SELECT * FROM ground_floor.desktops',
 'SELECT desktop_id, label, operator_name FROM ground_floor.desktops',
 NULL, false, false),
('find-own-desktop', 'result', NULL,
 'SELECT desktop_id, label FROM ground_floor.desktops WHERE operator_name = $1',
 'SELECT desktop_id, label FROM ground_floor.desktops WHERE operator_name = $1',
 NULL, true, false),
('list-tables', 'result', NULL,
 'SELECT table_name FROM information_schema.tables
WHERE table_schema = ''ground_floor'' AND table_type = ''BASE TABLE''',
 'SELECT table_name FROM information_schema.tables
WHERE table_schema = ''ground_floor'' AND table_type = ''BASE TABLE''',
 NULL, false, false),
('inspect-elevators', 'result', NULL, NULL,
 'SELECT elevator_id, label, door_state, current_floor FROM ground_floor.elevators',
 'SELECT 1 FROM ground_floor.elevators
WHERE (elevator_id, current_floor) IN ((''lift-01'', 0), (''lift-02'', 3))
HAVING count(*) = 2',
 false, false),
('operate-lift', 'state', NULL,
 'UPDATE ground_floor.elevators
SET door_state = ''closed'', current_floor = 1
WHERE elevator_id = ''lift-01'' AND door_state = ''open'' AND current_floor = 0',
 NULL, NULL, false, true);

INSERT INTO anchors (mission_id, source, asset_id) VALUES
('desktop-message', 'desktops', 'desk-01'),
('zolom-contact', 'desktops', 'desk-01'),
('find-server', 'desktops', 'desk-01'),
('inspect-database', 'objects', 'server-01'),
('list-desktops', 'objects', 'server-01'),
('find-own-desktop', 'objects', 'server-01'),
('list-tables', 'objects', 'server-01'),
('inspect-elevators', 'objects', 'server-01'),
('operate-lift', 'elevators', 'lift-01');

INSERT INTO unlocks (mission_id, unlocks_mission_id) VALUES
('desktop-message', 'zolom-contact'),
('zolom-contact', 'find-server'),
('find-server', 'inspect-database'),
('inspect-database', 'list-desktops'),
('list-desktops', 'find-own-desktop'),
('find-own-desktop', 'list-tables'),
('list-tables', 'inspect-elevators'),
('inspect-elevators', 'operate-lift');
