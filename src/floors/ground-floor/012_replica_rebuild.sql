ALTER TABLE world.objects DROP CONSTRAINT IF EXISTS objects_asset_key_check;
ALTER TABLE world.objects ADD CONSTRAINT objects_asset_key_check CHECK (asset_key IS NULL OR asset_key IN ('player', 'server', 'server-rack', 'chair', 'console-terminal', 'cooling-unit', 'storage-tank', 'generator', 'reactor-core', 'power-distribution-unit', 'supply-crate', 'wall-light-panel', 'command-table', 'command-chair', 'light-tube', 'crew-locker', 'med-bed', 'med-fridge', 'cryo-tube', 'crew-bed', 'floor-grate', 'holo-door-arch'));
DELETE FROM world.objects WHERE id NOT IN ('player', 'server-01', 'board-01', 'rack-01', 'rack-02', 'rack-03', 'rack-04', 'rack-05', 'rack-06');
UPDATE world.objects AS object SET (x, y, width, height) = (layout.x, layout.y, layout.w, layout.h)
FROM (VALUES
    ('player', 296, 1000, 220, 580),
    ('server-01', 16, 1328, 16, 850),
    ('board-01', 860, 784, 944, 300),
    ('rack-01', 16, 600, 16, 400),
    ('rack-02', 16, 700, 16, 480),
    ('rack-03', 16, 800, 16, 560),
    ('rack-04', 1580, 790, 1040, 480),
    ('rack-05', 784, 1260, 500, 760),
    ('rack-06', 784, 1360, 500, 850)
) AS layout(id, x, y, w, h)
WHERE object.id = layout.id;
UPDATE ground_floor.desktop_placements AS placement SET (x, y) = (layout.x, layout.y)
FROM (VALUES
    ('desk-01', 305, 890, 188, 470),
    ('desk-02', 465, 890, 340, 330),
    ('desk-03', 625, 890, 340, 760),
    ('desk-04', 305, 1190, 180, 150),
    ('desk-05', 465, 1190, 840, 150),
    ('desk-06', 625, 1190, 1380, 820)
) AS layout(id, old_x, old_y, x, y)
WHERE placement.desktop_id = layout.id AND (placement.x, placement.y) = (layout.old_x, layout.old_y);
UPDATE ground_floor.elevator_placements AS placement SET (x, y) = (layout.x, layout.y)
FROM (VALUES ('lift-01', 2480, 280, 1290, 300), ('lift-02', 2660, 280, 1410, 300)) AS layout(id, old_x, old_y, x, y)
WHERE placement.elevator_id = layout.id AND (placement.x, placement.y) = (layout.old_x, layout.old_y);
UPDATE world.npcs AS npc SET (x, y) = (layout.x, layout.y)
FROM (VALUES
    ('elliot', 140, 170),
    ('ivo', 1340, 850),
    ('mara', 376, 850),
    ('rowan', 790, 170),
    ('sana', 376, 420)
) AS layout(id, x, y)
WHERE npc.id = layout.id;
