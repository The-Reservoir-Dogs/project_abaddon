ALTER TABLE world.npcs ALTER COLUMN id SET DEFAULT world.next_id('npc', 'world.npcs', 'id');
ALTER TABLE ground_floor.elevators ALTER COLUMN elevator_id
    SET DEFAULT world.next_id('lift', 'ground_floor.elevators', 'elevator_id');
ALTER TABLE ground_floor.devices ALTER COLUMN device_id
    SET DEFAULT world.next_id('dev', 'ground_floor.devices', 'device_id');
ALTER TABLE ground_floor.sectors ALTER COLUMN sector_id
    SET DEFAULT world.next_id('sector', 'ground_floor.sectors', 'sector_id');
ALTER TABLE ground_floor.pdus ALTER COLUMN pdu_id
    SET DEFAULT world.next_id('pdu', 'ground_floor.pdus', 'pdu_id');
