ALTER TABLE world.objects DROP CONSTRAINT objects_asset_key_check;
ALTER TABLE world.objects ADD CHECK (asset_key IS NULL OR asset_key IN (
    'player', 'server-rack', 'lockers', 'crate', 'chair', 'bench', 'plant', 'vending',
    'cooler', 'sofa', 'meeting-table', 'board', 'server', 'coffee-table', 'stool',
    'battery', 'kiosk', 'barrier'
));
ALTER TABLE world.npcs DROP CONSTRAINT npcs_x_check, DROP CONSTRAINT npcs_y_check;
ALTER TABLE world.npcs ADD CHECK (x BETWEEN 26 AND 1734), ADD CHECK (y BETWEEN 52 AND 1054);

-- Resize only the old default layouts; keep player-authored geometry intact.
UPDATE world.objects AS object
SET (x, y, width, height) = (layout.x, layout.y, layout.w, layout.h)
FROM (VALUES
    ('player', 476, 320, 32, 40, 456, 310, 32, 40),
    ('server-01', 144, 320, 110, 72, 156, 328, 86, 56),
    ('sofa-01', 76, 522, 156, 60, 93, 528, 122, 47),
    ('coffee-table', 122, 607, 120, 73, 135, 615, 94, 57),
    ('stool-01', 79, 646, 32, 35, 82, 650, 25, 27),
    ('stool-02', 259, 623, 33, 36, 262, 627, 26, 28),
    ('table-01', 1014, 570, 147, 110, 1030, 582, 115, 86),
    ('board-01', 980, 388, 180, 42, 1000, 392, 140, 33),
    ('rack-01', 78, 110, 64, 84, 85, 119, 50, 66),
    ('rack-02', 168, 110, 64, 84, 175, 119, 50, 66),
    ('rack-03', 258, 110, 64, 84, 265, 119, 50, 66),
    ('rack-04', 78, 226, 64, 84, 85, 235, 50, 66),
    ('rack-05', 168, 226, 64, 84, 175, 235, 50, 66),
    ('rack-06', 258, 226, 64, 84, 265, 235, 50, 66),
    ('chair-01', 493, 284, 32, 34, 496, 287, 25, 27),
    ('chair-02', 645, 284, 32, 34, 648, 287, 25, 27),
    ('chair-03', 797, 284, 32, 34, 800, 287, 25, 27),
    ('chair-04', 493, 526, 32, 34, 496, 529, 25, 27),
    ('chair-05', 645, 526, 32, 34, 648, 529, 25, 27),
    ('chair-06', 797, 526, 32, 34, 800, 529, 25, 27),
    ('plant-01', 387, 43, 52, 70, 392, 50, 41, 55),
    ('plant-02', 859, 43, 52, 70, 864, 50, 41, 55),
    ('plant-03', 55, 429, 52, 70, 60, 436, 41, 55),
    ('plant-04', 323, 427, 52, 70, 328, 434, 41, 55),
    ('plant-05', 307, 677, 52, 70, 312, 684, 41, 55),
    ('plant-06', 1183, 341, 52, 70, 1188, 348, 41, 55),
    ('plant-07', 943, 684, 52, 70, 948, 691, 41, 55),
    ('meeting-chair-01', 1025, 531, 32, 34, 1028, 534, 25, 27),
    ('meeting-chair-02', 1111, 531, 32, 34, 1114, 534, 25, 27),
    ('meeting-chair-03', 1025, 679, 32, 34, 1028, 682, 25, 27),
    ('meeting-chair-04', 1111, 679, 32, 34, 1114, 682, 25, 27)
) AS layout(id, old_x, old_y, old_w, old_h, x, y, w, h)
WHERE object.id = layout.id
  AND (object.x, object.y, object.width, object.height) = (layout.old_x, layout.old_y, layout.old_w, layout.old_h);

UPDATE ground_floor.desktops AS object
SET (x, y, width, height) = (layout.x, layout.y, layout.w, layout.h)
FROM (VALUES
    ('desk-01', 444, 178, 134, 106, 459, 189, 104, 83),
    ('desk-02', 596, 178, 134, 106, 611, 189, 104, 83),
    ('desk-03', 748, 178, 134, 106, 763, 189, 104, 83),
    ('desk-04', 444, 420, 134, 106, 459, 431, 104, 83),
    ('desk-05', 596, 420, 134, 106, 611, 431, 104, 83),
    ('desk-06', 748, 420, 134, 106, 763, 431, 104, 83)
) AS layout(id, old_x, old_y, old_w, old_h, x, y, w, h)
WHERE object.desktop_id = layout.id
  AND (object.x, object.y, object.width, object.height) = (layout.old_x, layout.old_y, layout.old_w, layout.old_h);

UPDATE ground_floor.elevators AS object
SET (x, y, width, height) = (layout.x, layout.y, layout.w, layout.h)
FROM (VALUES
    ('lift-01', 950, 74, 128, 158, 964, 91, 100, 123),
    ('lift-02', 1094, 74, 128, 158, 1108, 91, 100, 123)
) AS layout(id, old_x, old_y, old_w, old_h, x, y, w, h)
WHERE object.elevator_id = layout.id
  AND (object.x, object.y, object.width, object.height) = (layout.old_x, layout.old_y, layout.old_w, layout.old_h);
