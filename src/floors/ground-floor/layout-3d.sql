UPDATE world.objects AS object
SET (x, y) = (layout.new_x, layout.new_y)
FROM (VALUES
    ('player', 456, 310, 320, 1100),
    ('server-01', 156, 328, 112, 984),
    ('rack-01', 85, 119, 48, 752),
    ('rack-02', 175, 119, 48, 880),
    ('rack-03', 265, 119, 48, 1120),
    ('rack-04', 85, 235, 48, 1248),
    ('rack-05', 175, 235, 744, 688),
    ('rack-06', 265, 235, 744, 816),
    ('chair-01', 496, 287, 350, 995),
    ('chair-02', 648, 287, 521, 855),
    ('chair-03', 800, 287, 638, 855),
    ('chair-04', 496, 529, 398, 1306),
    ('chair-05', 648, 529, 534, 1306),
    ('chair-06', 800, 529, 670, 1306),
    ('plant-01', 392, 50, 48, 670),
    ('plant-02', 864, 50, 788, 1440),
    ('plant-03', 60, 436, 56, 1430),
    ('plant-04', 328, 434, 792, 1000),
    ('plant-05', 312, 684, 1600, 360),
    ('plant-06', 1188, 348, 2280, 768),
    ('plant-07', 948, 691, 1090, 1970),
    ('meeting-chair-01', 1028, 534, 1270, 1450),
    ('meeting-chair-02', 1114, 534, 1520, 1450),
    ('meeting-chair-03', 1028, 682, 1270, 1710),
    ('meeting-chair-04', 1114, 682, 1520, 1710),
    ('sofa-01', 93, 528, 1670, 368),
    ('coffee-table', 135, 615, 1688, 485),
    ('stool-01', 82, 650, 1635, 500),
    ('stool-02', 262, 627, 1810, 500),
    ('table-01', 1030, 582, 1280, 1536),
    ('board-01', 1000, 392, 1328, 1230),
    ('archive-lockers', 1328, 124, 2310, 330),
    ('archive-lockers-02', 1408, 124, 2310, 415),
    ('archive-desk', 1552, 156, 2580, 622),
    ('archive-crate', 1645, 172, 2650, 1236),
    ('archive-bench', 1350, 350, 1750, 680),
    ('archive-sign', 1455, 398, 2030, 750),
    ('power-kiosk', 1354, 590, 2018, 1238),
    ('power-battery-01', 1500, 620, 1998, 1504),
    ('power-battery-02', 1580, 620, 2420, 1480),
    ('power-barrier', 1470, 725, 2330, 1712),
    ('power-crate', 1650, 883, 2680, 1814),
    ('power-sign', 1390, 935, 2190, 1248),
    ('south-vending', 140, 855, 1660, 543),
    ('south-cooler', 210, 865, 1740, 550),
    ('south-bench', 360, 940, 1640, 780),
    ('south-lockers', 640, 865, 2280, 770),
    ('south-plant', 875, 917, 2280, 532),
    ('south-sign', 996, 866, 1680, 722)
) AS layout(id, old_x, old_y, new_x, new_y)
WHERE object.id = layout.id AND (object.x, object.y) = (layout.old_x, layout.old_y);

UPDATE ground_floor.elevators AS object
SET (x, y) = (layout.new_x, layout.new_y)
FROM (VALUES
    ('lift-01', 964, 91, 2550, 310),
    ('lift-02', 1108, 91, 2685, 310)
) AS layout(id, old_x, old_y, new_x, new_y)
WHERE object.elevator_id = layout.id AND (object.x, object.y) = (layout.old_x, layout.old_y);

UPDATE world.npcs AS object
SET (x, y) = (layout.new_x, layout.new_y)
FROM (VALUES
    ('sana', 1480, 265, 2700, 1500),
    ('elliot', 1450, 820, 2350, 1570),
    ('mara', 328, 306, 655, 1030),
    ('rowan', 895, 345, 1120, 990),
    ('ivo', 738, 650, 1380, 1780)
) AS layout(id, old_x, old_y, new_x, new_y)
WHERE object.id = layout.id AND (object.x, object.y) = (layout.old_x, layout.old_y);

UPDATE ground_floor.desktops AS object
SET (x, y) = (layout.new_x, layout.new_y)
FROM (VALUES
    ('desk-01', 459, 189, 286, 1024),
    ('desk-02', 611, 189, 470, 888),
    ('desk-03', 763, 189, 595, 888),
    ('desk-04', 459, 431, 360, 1336),
    ('desk-05', 611, 431, 500, 1336),
    ('desk-06', 763, 431, 635, 1336)
) AS layout(id, old_x, old_y, new_x, new_y)
WHERE object.desktop_id = layout.id AND (object.x, object.y) = (layout.old_x, layout.old_y);

INSERT INTO world.objects (id, kind, label, x, y, width, height, layer, solid, asset_key) VALUES
    ('lab-console', 'prop', 'Systems Diagnostics', 144, 140, 74, 62, 10, true, 'kiosk'),
    ('lab-cell', 'prop', 'Isolated Power Cell', 620, 158, 60, 60, 10, true, 'battery'),
    ('med-pod-01', 'prop', 'Stasis Pod A', 960, 112, 78, 128, 10, true, 'med-pod'),
    ('med-pod-02', 'prop', 'Stasis Pod B', 1090, 112, 78, 128, 10, true, 'med-pod'),
    ('med-pod-03', 'prop', 'Stasis Pod C', 1316, 300, 78, 128, 10, true, 'med-pod'),
    ('crew-bunk-01', 'prop', 'Crew Bunk A', 1820, 322, 72, 128, 10, true, 'bunk'),
    ('crew-bunk-02', 'prop', 'Crew Bunk B', 1936, 322, 72, 128, 10, true, 'bunk'),
    ('crew-bunk-03', 'prop', 'Crew Bunk C', 2052, 322, 72, 128, 10, true, 'bunk'),
    ('reactor-core', 'prop', 'Reactor Core', 2188, 1470, 112, 112, 10, true, 'reactor'),
    ('coolant-cell', 'prop', 'Coolant Reserve', 2440, 2012, 56, 56, 10, true, 'battery'),
    ('server-air-handler', 'prop', 'Server Air Handler', 58, 1328, 85, 46, 10, true, 'air-handler'),
    ('reactor-air-handler', 'prop', 'Reactor Air Handler', 2460, 1580, 82, 50, 10, true, 'air-handler'),
    ('coolant-pump-01', 'prop', 'Coolant Loop A', 1980, 2000, 105, 70, 10, true, 'coolant-pump'),
    ('coolant-pump-02', 'prop', 'Coolant Loop B', 2150, 2000, 105, 70, 10, true, 'coolant-pump'),
    ('lab-scanner', 'prop', 'Systems Diagnostic Scanner', 590, 350, 98, 70, 10, true, 'scanner-gantry'),
    ('cargo-scanner', 'prop', 'Cargo Intake Scanner', 2630, 1675, 98, 70, 10, true, 'scanner-gantry')
ON CONFLICT (id) DO NOTHING;
