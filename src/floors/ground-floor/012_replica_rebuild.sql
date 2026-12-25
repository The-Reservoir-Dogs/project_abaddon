ALTER TABLE world.objects DROP CONSTRAINT IF EXISTS objects_asset_key_check;
ALTER TABLE world.objects ADD CONSTRAINT objects_asset_key_check CHECK (asset_key IS NULL OR asset_key IN ('player', 'server', 'server-rack', 'chair', 'console-terminal', 'cooling-unit', 'storage-tank', 'generator', 'reactor-core', 'power-distribution-unit', 'supply-crate', 'wall-light-panel', 'command-table', 'command-chair', 'light-tube', 'crew-locker', 'med-bed', 'med-fridge', 'cryo-tube', 'crew-bed', 'floor-grate', 'holo-door-arch'));
DELETE FROM world.objects WHERE id NOT IN ('player', 'server-01', 'board-01', 'rack-01', 'rack-02', 'rack-03', 'rack-04', 'rack-05', 'rack-06');
UPDATE world.objects AS object SET (x, y, width, height) = (layout.x, layout.y, layout.w, layout.h)
FROM (VALUES
    ('player', 296, 1000, 32, 40),
    ('server-01', 16, 1328, 86, 56),
    ('board-01', 860, 784, 140, 16),
    ('rack-01', 16, 600, 50, 66),
    ('rack-02', 16, 700, 50, 66),
    ('rack-03', 16, 800, 50, 66),
    ('rack-04', 1580, 790, 50, 66),
    ('rack-05', 784, 1260, 50, 66),
    ('rack-06', 784, 1360, 50, 66)
) AS layout(id, x, y, w, h)
WHERE object.id = layout.id;
UPDATE ground_floor.desktop_placements AS placement SET (x, y) = (layout.x, layout.y)
FROM (VALUES
    ('desk-01', 305, 890, 260, 900),
    ('desk-02', 465, 890, 460, 900),
    ('desk-03', 625, 890, 360, 1180),
    ('desk-04', 305, 1190, 300, 300),
    ('desk-05', 465, 1190, 1350, 300),
    ('desk-06', 625, 1190, 930, 300)
) AS layout(id, old_x, old_y, x, y)
WHERE placement.desktop_id = layout.id AND (placement.x, placement.y) = (layout.old_x, layout.old_y);
UPDATE ground_floor.elevator_placements AS placement SET (x, y) = (layout.x, layout.y)
FROM (VALUES ('lift-01', 2480, 280, 2040, 524), ('lift-02', 2660, 280, 2220, 524)) AS layout(id, old_x, old_y, x, y)
WHERE placement.elevator_id = layout.id AND (placement.x, placement.y) = (layout.old_x, layout.old_y);
UPDATE world.npcs AS npc SET (x, y) = (layout.x, layout.y)
FROM (VALUES
    ('elliot', 150, 400),
    ('ivo', 2000, 1300),
    ('mara', 560, 1100),
    ('rowan', 1350, 440),
    ('sana', 560, 1280)
) AS layout(id, x, y)
WHERE npc.id = layout.id;
