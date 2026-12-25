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
('zolom-contact', 1, 'Zolom', 'Hey, don’t panic. I hacked your system. Listen carefully. The entire world is controlled by They, through the chip you carry.'),
('zolom-contact', 2, 'Zolom', 'I got rid of my chip through an update that had a vulnerability. Only you and I received it. I hacked this data centre’s external database to fetch your data, but I cannot access any database inside this data centre.'),
('zolom-contact', 3, 'Zolom', 'Could you help me bring humanity back?'),
('find-server', 1, 'Zolom', 'Great! Let’s inspect the database in your place first. Are you able to find any server in your place? Try the left corner of the Ground Floor.'),
('inspect-database', 1, 'Zolom', 'What you are seeing is the editor. It runs queries to access the database, and the database understands its own language called SQL. I can’t see the schema, so run this to show me what this console is connected to:'),
('list-desktops', 1, 'Zolom', 'What you are seeing are the tables and the columns in a database. The entire Ground Floor’s state is managed by this one database. Let’s list all the desktop workstations on this floor:'),
('find-own-desktop', 1, 'Zolom', 'That is every desktop on the Ground Floor. Let’s find your desktop alone. For that, we need a WHERE clause. $1 is your name:'),
('list-tables', 1, 'Zolom', 'Ok, let’s explore more about this floor. Could you run this query to list every table?'),
('inspect-elevators', 1, 'Zolom', 'Hey, I found an elevators table. Could you query it and find all the columns it has? Write this one yourself.'),
('operate-lift', 1, 'Zolom', 'There are two elevators. One is standing at the third floor and the other is here on the Ground Floor. Go near the elevator and run this command, which I’ll explain to you later.');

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
