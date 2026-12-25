UPDATE world.objects AS object SET x = layout.x, y = layout.y
FROM (VALUES
    ('rack-01', 360, 420, 520, 920),
    ('rack-02', 360, 500, 620, 920),
    ('rack-03', 380, 580, 760, 920),
    ('rack-04', 1132, 532, 860, 920),
    ('rack-05', 540, 560, 520, 1030),
    ('rack-06', 620, 560, 860, 1030)
) AS layout (id, old_x, old_y, x, y)
WHERE object.id = layout.id AND object.kind = 'prop'
    AND object.asset_key = 'server-rack'
    AND object.x = layout.old_x AND object.y = layout.old_y
    AND object.width = 50 AND object.height = 66;
