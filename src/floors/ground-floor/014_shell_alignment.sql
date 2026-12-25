-- Align interactive rows to the region-coloured shell GLB. The shell models
-- walls, room floors and the Sentinel ring, so the procedural ring dressing goes.
-- The shell GLB models all room furniture, so the replica dressing rows are duplicates.
DELETE FROM world.objects WHERE id IN ('crew-locker-01', 'crew-locker-02', 'crew-reactor', 'crew-chair', 'med-bed-01', 'med-bed-02', 'med-bed-03', 'med-bed-04', 'tank-01', 'tank-02', 'tank-bed', 'cryo-fridge', 'ops-screen', 'ops-chair', 'relay-console', 'relay-arch', 'gen-core', 'gen-screen', 'gen-tank-01', 'gen-tank-02', 'gen-tank-03', 'gen-crate', 'ring-table-n', 'ring-table-s', 'ring-table-w', 'ring-table-e', 'ring-table-nw', 'ring-table-ne', 'ring-table-sw', 'ring-table-se', 'ring-chair-n', 'ring-chair-s', 'ring-chair-w', 'ring-chair-e', 'ring-chair-nw', 'ring-chair-ne', 'ring-chair-sw', 'ring-chair-se', 'ring-tube-nw', 'ring-tube-ne', 'ring-tube-sw', 'ring-tube-se', 'ctl-bed', 'ctl-light');
UPDATE world.objects AS object SET (x, y) = (layout.x, layout.y)
FROM (VALUES
    ('player', 220, 560, 220, 580),
    ('server-01', 48, 700, 16, 850),
    ('board-01', 880, 200, 944, 300),
    ('rack-01', 380, 420, 16, 400),
    ('rack-02', 380, 500, 16, 480),
    ('rack-03', 380, 580, 16, 560),
    ('rack-04', 1132, 532, 1040, 480),
    ('rack-05', 540, 560, 500, 760),
    ('rack-06', 620, 560, 500, 850)
) AS layout(id, x, y, old_x, old_y)
WHERE object.id = layout.id
  AND (object.x, object.y) = (layout.old_x, layout.old_y);
UPDATE ground_floor.desktop_placements AS placement SET (x, y) = (layout.x, layout.y)
FROM (VALUES
    ('desk-01', 188, 470, 190, 440),
    ('desk-02', 340, 330, 280, 660),
    ('desk-03', 340, 760, 296, 600),
    ('desk-04', 180, 150, 150, 150),
    ('desk-05', 840, 150, 560, 150),
    ('desk-06', 1380, 820, 900, 320)
) AS layout(id, old_x, old_y, x, y)
WHERE placement.desktop_id = layout.id AND (placement.x, placement.y) = (layout.old_x, layout.old_y);
UPDATE ground_floor.elevator_placements AS placement SET (x, y) = (layout.x, layout.y)
FROM (VALUES ('lift-01', 1290, 300, 720, 32), ('lift-02', 1410, 300, 1090, 708)) AS layout(id, old_x, old_y, x, y)
WHERE placement.elevator_id = layout.id AND (placement.x, placement.y) = (layout.old_x, layout.old_y);
UPDATE world.npcs AS npc SET (x, y) = (layout.x, layout.y)
FROM (VALUES
    ('elliot', 140, 170, 240, 250),
    ('ivo', 1340, 850, 1320, 880),
    ('mara', 376, 850, 120, 560),
    ('rowan', 790, 170, 640, 240),
    ('sana', 376, 420, 300, 540)
) AS layout(id, old_x, old_y, x, y)
WHERE npc.id = layout.id AND (npc.x, npc.y) = (layout.old_x, layout.old_y);
UPDATE ground_floor.desktop_placements SET (width, height) = (80, 56)
WHERE desktop_id = 'desk-03' AND (x, y) = (296, 600);
UPDATE ground_floor.elevator_placements SET (width, height) = (64, 56)
WHERE elevator_id = 'lift-01' AND (x, y) = (720, 32);
