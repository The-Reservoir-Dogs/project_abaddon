INSERT INTO world.objects (id, kind, label, x, y, width, height, layer, solid, asset_key) VALUES
('archive-lockers', 'prop', 'Archive Lockers', 1328, 124, 62, 52, 10, true, 'lockers'),
('archive-lockers-02', 'prop', 'Intake Lockers', 1408, 124, 62, 52, 10, true, 'lockers'),
('archive-desk', 'prop', 'Catalog Kiosk', 1552, 156, 34, 40, 10, true, 'kiosk'),
('archive-crate', 'prop', 'Sealed Records', 1645, 172, 37, 24, 10, true, 'crate'),
('archive-bench', 'prop', 'Records Bench', 1350, 350, 72, 32, 10, true, 'bench'),
('archive-sign', 'sign', 'Records Annex', 1455, 398, 108, 25, 10, false, 'board'),
('power-kiosk', 'prop', 'Power Monitor', 1354, 590, 34, 40, 10, true, 'kiosk'),
('power-battery-01', 'prop', 'Backup Battery A', 1500, 620, 48, 38, 10, true, 'battery'),
('power-battery-02', 'prop', 'Backup Battery B', 1580, 620, 48, 38, 10, true, 'battery'),
('power-barrier', 'prop', 'Service Barrier', 1470, 725, 80, 24, 10, true, 'barrier'),
('power-crate', 'prop', 'Spare Power Modules', 1650, 883, 37, 24, 10, true, 'crate'),
('power-sign', 'sign', 'Power Bay', 1390, 935, 100, 25, 10, false, 'board'),
('south-vending', 'prop', 'Ration Dispenser', 140, 855, 38, 52, 10, true, 'vending'),
('south-cooler', 'prop', 'Water Refill', 210, 865, 28, 37, 10, true, 'cooler'),
('south-bench', 'prop', 'Staff Bench', 360, 940, 72, 32, 10, true, 'bench'),
('south-lockers', 'prop', 'Staff Lockers', 640, 865, 62, 52, 10, true, 'lockers'),
('south-plant', 'prop', 'Atrium Planter', 875, 917, 36, 49, 10, true, 'plant'),
('south-sign', 'sign', 'Staff Concourse', 996, 866, 125, 25, 10, false, 'board')
ON CONFLICT (id) DO NOTHING;

INSERT INTO world.npcs (id, name, job, x, y, avatar, behavior, wander_radius, speed) VALUES
('sana', 'Sana', 'Records Archivist', 1480, 265, 'violet', 'wander', 115, 38),
('elliot', 'Elliot', 'Power Technician', 1450, 820, 'teal', 'wander', 120, 41)
ON CONFLICT (id) DO NOTHING;
