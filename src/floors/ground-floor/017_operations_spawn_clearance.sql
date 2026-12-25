-- Leave clearance around the default player spawn and keep edited staff positions.
UPDATE world.npcs SET y = 604
WHERE id = 'mara' AND (x, y) = (120, 560);
