ALTER TABLE world.npcs DROP CONSTRAINT npcs_x_check, DROP CONSTRAINT npcs_y_check;
ALTER TABLE world.npcs ADD CHECK (x BETWEEN 0 AND 2784), ADD CHECK (y BETWEEN 0 AND 2136);

ALTER TABLE world.objects DROP CONSTRAINT objects_asset_key_check;
ALTER TABLE world.objects ADD CHECK (asset_key IS NULL OR asset_key IN (
    'player', 'server-rack', 'lockers', 'crate', 'chair', 'bench', 'plant', 'vending',
    'cooler', 'sofa', 'meeting-table', 'board', 'server', 'coffee-table', 'stool',
    'battery', 'kiosk', 'barrier', 'med-pod', 'bunk', 'reactor',
    'air-handler', 'coolant-pump', 'scanner-gantry'
));
