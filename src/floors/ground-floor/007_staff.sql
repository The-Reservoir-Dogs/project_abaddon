UPDATE world.npcs AS npc
SET name = staff.name, job = staff.job
FROM (VALUES
    ('mara', 'Mara', 'Nora', 'Dispatch Operator'),
    ('sana', 'Sana', 'Mina', 'Operations Operator'),
    ('elliot', 'Elliot', 'Jules', 'Service Operator')
) AS staff (id, old_name, name, job)
WHERE npc.id = staff.id AND npc.name = staff.old_name;
