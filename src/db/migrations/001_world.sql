CREATE SCHEMA world;

CREATE TABLE world.objects (
    id text PRIMARY KEY CHECK (length(id) BETWEEN 1 AND 80),
    kind text NOT NULL DEFAULT 'prop' CHECK (kind = 'prop'),
    x integer NOT NULL CHECK (x BETWEEN -32768 AND 32767),
    y integer NOT NULL CHECK (y BETWEEN -32768 AND 32767),
    width integer NOT NULL CHECK (width BETWEEN 1 AND 4096),
    height integer NOT NULL CHECK (height BETWEEN 1 AND 4096),
    layer integer NOT NULL DEFAULT 0 CHECK (layer BETWEEN -128 AND 127),
    label text NOT NULL DEFAULT '' CHECK (length(label) <= 120),
    solid boolean NOT NULL DEFAULT false,
    asset_key text,
    cta_key text
);

CREATE VIEW world.scene_objects AS
SELECT 'objects'::text AS source, id, kind, x, y, width, height, layer,
       label, solid, asset_key AS "assetKey", cta_key AS "ctaKey",
       NULL::jsonb AS attrs
FROM world.objects;
