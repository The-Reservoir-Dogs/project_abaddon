CREATE OR REPLACE FUNCTION world.next_id(prefix text, relation regclass, key text) RETURNS text
LANGUAGE plpgsql VOLATILE AS $$
DECLARE
    result text;
BEGIN
    EXECUTE format(
        'SELECT $1 || (coalesce(max(substring(%I from $2)::numeric), 0) + 1) FROM %s', key, relation
    ) INTO result USING prefix, '^' || prefix || '([0-9]+)$';
    RETURN result;
END
$$;

CREATE OR REPLACE PROCEDURE world.rename_id(relation regclass, key text, old_id text, new_id text)
LANGUAGE plpgsql AS $$
DECLARE
    present boolean;
BEGIN
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM %s WHERE %I = $1)', relation, key)
        INTO present USING old_id;
    IF NOT present THEN RETURN; END IF;
    EXECUTE format('UPDATE %s SET %I = $1 WHERE %I = $2', relation, key, key)
        USING world.next_id(rtrim(new_id, '0123456789'), relation, key), new_id;
    EXECUTE format('UPDATE %s SET %I = $1 WHERE %I = $2', relation, key, key)
        USING new_id, old_id;
END
$$;
REVOKE ALL ON PROCEDURE world.rename_id FROM PUBLIC;

ALTER TABLE world.objects ALTER COLUMN id SET DEFAULT world.next_id('obj', 'world.objects', 'id');
