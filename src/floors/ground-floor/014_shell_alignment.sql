-- Align interactive rows to the region-coloured shell GLB. The shell models
-- walls, room floors and the Sentinel ring, so the procedural ring dressing goes.
DELETE FROM world.objects WHERE id LIKE 'ring-table-%' OR id LIKE 'ring-tube-%';
UPDATE world.objects AS object SET (x, y) = (layout.x, layout.y)
FROM (VALUES
    ('player', 220, 560, 220, 580, NULL),
    ('server-01', 48, 700, 16, 850, NULL),
    ('board-01', 880, 200, 944, 300, NULL),
    ('rack-01', 380, 420, 16, 400, NULL),
    ('rack-02', 380, 500, 16, 480, NULL),
    ('rack-03', 380, 580, 16, 560, NULL),
    ('rack-04', 1132, 532, 1040, 480, NULL),
    ('rack-05', 540, 560, 500, 760, NULL),
    ('rack-06', 620, 560, 500, 850, NULL)
) AS layout(id, x, y, old_x, old_y, alt_y)
WHERE object.id = layout.id
  AND (object.x, object.y) IN ((layout.old_x, layout.old_y), (layout.old_x, COALESCE(layout.alt_y, layout.old_y)));
UPDATE ground_floor.desktop_placements AS placement SET (x, y) = (layout.x, layout.y)
FROM (VALUES
    ('desk-01', 188, 470, 190, 440),
    ('desk-02', 340, 330, 280, 660),
    ('desk-03', 340, 760, 312, 672),
    ('desk-04', 180, 150, 150, 150),
    ('desk-05', 840, 150, 560, 150),
    ('desk-06', 1380, 820, 900, 320)
) AS layout(id, old_x, old_y, x, y)
WHERE placement.desktop_id = layout.id AND (placement.x, placement.y) = (layout.old_x, layout.old_y);
UPDATE ground_floor.elevator_placements AS placement SET (x, y) = (layout.x, layout.y)
FROM (VALUES ('lift-01', 1290, 300, 1264, 764), ('lift-02', 1410, 300, 1090, 708)) AS layout(id, old_x, old_y, x, y)
WHERE placement.elevator_id = layout.id AND (placement.x, placement.y) = (layout.old_x, layout.old_y);
UPDATE world.npcs AS npc SET (x, y) = (layout.x, layout.y)
FROM (VALUES
    ('elliot', 140, 170, 240, 250),
    ('ivo', 1340, 850, 1320, 880),
    ('mara', 376, 850, 376, 720),
    ('rowan', 790, 170, 640, 240),
    ('sana', 376, 420, 300, 500)
) AS layout(id, old_x, old_y, x, y)
WHERE npc.id = layout.id AND (npc.x, npc.y) = (layout.old_x, layout.old_y);
