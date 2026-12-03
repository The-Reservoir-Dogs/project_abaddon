UPDATE world.objects AS object
SET (x, y) = (layout.new_x, layout.new_y)
FROM (VALUES
    ('player', 320, 1100, 322, 1126),
    ('plant-06', 2280, 768, 2368, 768),
    ('chair-01', 350, 995, 325, 983),
    ('chair-02', 521, 855, 509, 987),
    ('chair-03', 638, 855, 634, 987),
    ('chair-04', 398, 1306, 399, 1295),
    ('chair-05', 534, 1306, 539, 1295),
    ('chair-06', 670, 1306, 674, 1295)
) AS layout(id, old_x, old_y, new_x, new_y)
WHERE object.id = layout.id AND (object.x, object.y) = (layout.old_x, layout.old_y);
