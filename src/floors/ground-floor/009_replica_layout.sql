-- Replica layout: server aisle on the west wall, Database Server in the
-- south-west (left) corner, two clean desk rows. Only default positions move.
UPDATE world.objects AS object
SET (x, y) = (layout.new_x, layout.new_y)
FROM (VALUES
    ('server-01', 112, 984, 40, 1452),
    ('player', 322, 1126, 300, 985),
    ('plant-03', 56, 1430, 700, 1440),
    ('server-air-handler', 58, 1328, 190, 1470),
    ('rack-01', 48, 752, 40, 760),
    ('rack-02', 48, 880, 40, 880),
    ('rack-03', 48, 1120, 40, 1000),
    ('rack-04', 48, 1248, 170, 760),
    ('rack-05', 744, 688, 170, 880),
    ('rack-06', 744, 816, 170, 1000),
    ('chair-01', 325, 983, 345, 990),
    ('chair-02', 509, 987, 505, 990),
    ('chair-03', 634, 987, 665, 990),
    ('chair-04', 399, 1295, 345, 1290),
    ('chair-05', 539, 1295, 505, 1290),
    ('chair-06', 674, 1295, 665, 1290)
) AS layout(id, old_x, old_y, new_x, new_y)
WHERE object.id = layout.id AND (object.x, object.y) = (layout.old_x, layout.old_y);

UPDATE ground_floor.desktop_placements AS placement
SET (x, y) = (layout.new_x, layout.new_y)
FROM (VALUES
    ('desk-01', 286, 1024, 305, 890),
    ('desk-02', 470, 888, 465, 890),
    ('desk-03', 595, 888, 625, 890),
    ('desk-04', 360, 1336, 305, 1190),
    ('desk-05', 500, 1336, 465, 1190),
    ('desk-06', 635, 1336, 625, 1190)
) AS layout(id, old_x, old_y, new_x, new_y)
WHERE placement.desktop_id = layout.id AND (placement.x, placement.y) = (layout.old_x, layout.old_y);

UPDATE ground_floor.elevator_placements AS placement
SET (x, y) = (layout.new_x, layout.new_y)
FROM (VALUES
    ('lift-01', 2550, 310, 2480, 280),
    ('lift-02', 2685, 310, 2660, 280)
) AS layout(id, old_x, old_y, new_x, new_y)
WHERE placement.elevator_id = layout.id AND (placement.x, placement.y) = (layout.old_x, layout.old_y);
