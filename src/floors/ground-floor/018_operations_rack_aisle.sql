-- Leave a generous east-side aisle without moving player-edited equipment.
UPDATE world.objects SET x = 360
WHERE kind = 'prop' AND width = 50 AND height = 66 AND x = 380
  AND ((id = 'rack-01' AND y = 420) OR (id = 'rack-02' AND y = 500));
