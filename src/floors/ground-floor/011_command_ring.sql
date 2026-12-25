ALTER TABLE world.objects DROP CONSTRAINT IF EXISTS objects_asset_key_check;
ALTER TABLE world.objects ADD CONSTRAINT objects_asset_key_check CHECK (asset_key IS NULL OR asset_key IN ('player', 'server', 'server-rack', 'chair', 'console-terminal', 'cooling-unit', 'storage-tank', 'generator', 'reactor-core', 'power-distribution-unit', 'supply-crate', 'wall-light-panel', 'command-table', 'command-chair', 'light-tube'));
INSERT INTO world.objects (id, kind, x, y, width, height, layer, label, solid, asset_key, cta_key) VALUES
('ring-table-n', 'prop', 1378, 1950, 60, 30, 10, 'Command Table', true, 'command-table', NULL),
('ring-table-s', 'prop', 1378, 2050, 60, 30, 10, 'Command Table', true, 'command-table', NULL),
('ring-table-w', 'prop', 1320, 1990, 30, 44, 10, 'Command Table', true, 'command-table', NULL),
('ring-table-e', 'prop', 1466, 1990, 30, 44, 10, 'Command Table', true, 'command-table', NULL),
('ring-chair-w', 'prop', 1358, 2005, 25, 27, 10, 'Command Chair', true, 'command-chair', NULL),
('ring-chair-e', 'prop', 1430, 2005, 25, 27, 10, 'Command Chair', true, 'command-chair', NULL),
('ring-tube-nw', 'prop', 1290, 1940, 16, 16, 10, 'Light Tube', true, 'light-tube', NULL),
('ring-tube-ne', 'prop', 1510, 1940, 16, 16, 10, 'Light Tube', true, 'light-tube', NULL),
('ring-tube-sw', 'prop', 1290, 2070, 16, 16, 10, 'Light Tube', true, 'light-tube', NULL),
('ring-tube-se', 'prop', 1510, 2070, 16, 16, 10, 'Light Tube', true, 'light-tube', NULL)
ON CONFLICT (id) DO NOTHING;
