-- Keep the lift solid, but leave a full player footprint south of it on the
-- approach to the Generator Hall's east passage. Preserve edited placements.
UPDATE ground_floor.elevator_placements SET y = 680
WHERE elevator_id = 'lift-02' AND (x, y, width, height) = (1090, 708, 100, 123);
