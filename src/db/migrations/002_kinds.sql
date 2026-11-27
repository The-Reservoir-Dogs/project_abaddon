ALTER TABLE world.objects DROP CONSTRAINT objects_kind_check;
ALTER TABLE world.objects ADD CHECK (kind IN ('player', 'terminal', 'prop', 'sign'));
ALTER TABLE world.objects ADD CHECK (asset_key IS NULL OR asset_key IN (
    'player', 'server-rack', 'lockers', 'crate', 'chair', 'bench', 'plant',
    'vending', 'cooler', 'sofa', 'meeting-table', 'board', 'server', 'coffee-table', 'stool'
));
ALTER TABLE world.objects ADD CHECK (cta_key IS NULL OR cta_key IN ('open-db-editor', 'inspect-prop'));
CREATE UNIQUE INDEX one_player ON world.objects (kind) WHERE kind = 'player';

CREATE ROLE abaddon_player NOLOGIN;
GRANT USAGE ON SCHEMA world TO abaddon_player;
GRANT SELECT ON world.scene_objects TO abaddon_player;
GRANT SELECT, INSERT, DELETE ON world.objects TO abaddon_player;
GRANT UPDATE (kind, x, y, width, height, layer, label, solid, asset_key, cta_key)
    ON world.objects TO abaddon_player;

CREATE TABLE abaddon_internal.departure (singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton));
