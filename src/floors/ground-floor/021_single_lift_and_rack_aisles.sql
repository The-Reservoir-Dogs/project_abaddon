DELETE FROM ground_floor.elevators WHERE elevator_id = 'lift-01';

UPDATE ground_floor.elevators
SET cta_key = 'operate-lift', door_state = 'open', current_floor = 0
WHERE elevator_id = 'lift-02' AND cta_key IS NULL
    AND door_state = 'closed' AND current_floor = 3;

UPDATE world.objects AS object SET x = layout.x, y = layout.y
FROM (VALUES
    ('rack-01', 520, 920, 540, 880),
    ('rack-02', 620, 920, 540, 956),
    ('rack-03', 760, 920, 540, 1032),
    ('rack-04', 860, 920, 840, 880),
    ('rack-05', 520, 1030, 840, 956),
    ('rack-06', 860, 1030, 840, 1032)
) AS layout (id, old_x, old_y, x, y)
WHERE object.id = layout.id AND object.asset_key = 'server-rack'
    AND object.x = layout.old_x AND object.y = layout.old_y
    AND object.width = 50 AND object.height = 66;
