CREATE FUNCTION ground_floor.move_lift() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    NEW.door_state := CASE WHEN NEW.current_floor = 0 THEN 'open' ELSE 'closed' END;
    RETURN NEW;
END
$$;
CREATE TRIGGER move_lift BEFORE UPDATE ON ground_floor.elevators
    FOR EACH ROW WHEN (OLD.current_floor <> NEW.current_floor)
    EXECUTE FUNCTION ground_floor.move_lift();

UPDATE ground_floor.elevator_placements SET x = 1240, y = 184, width = 152, height = 128
WHERE elevator_id = 'lift1' AND (x, y, width, height) = (1266, 184, 100, 72)
    AND NOT EXISTS (
        SELECT 1 FROM world.scene_objects
        WHERE solid AND NOT (source = 'elevators' AND id = 'lift1')
            AND x < 1392 AND x + width > 1240 AND y < 312 AND y + height > 184
    );

UPDATE ground_floor.prop_placements SET x = 1300, y = 232
WHERE prop_id = 'player'
    AND x < 1392 AND x + width > 1240 AND y < 312 AND y + height > 184
    AND EXISTS (
        SELECT 1 FROM ground_floor.elevator_placements
        WHERE elevator_id = 'lift1' AND (x, y, width, height) = (1240, 184, 152, 128)
    );
