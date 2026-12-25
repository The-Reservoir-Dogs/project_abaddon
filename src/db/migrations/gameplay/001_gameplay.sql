CREATE TABLE missions (
    mission_id text PRIMARY KEY,
    floor_id text NOT NULL,
    title text NOT NULL,
    mission_type text NOT NULL CHECK (mission_type IN ('main', 'sub')),
    parent_mission_id text REFERENCES missions (mission_id) ON DELETE RESTRICT,
    sort_order integer NOT NULL,
    CHECK ((mission_type = 'main') = (parent_mission_id IS NULL)),
    UNIQUE (floor_id, sort_order)
);

CREATE TABLE dialogue (
    mission_id text NOT NULL REFERENCES missions (mission_id),
    sort_order integer NOT NULL,
    speaker text NOT NULL CHECK (speaker IN ('Anonymous', 'Zolom')),
    text text NOT NULL,
    PRIMARY KEY (mission_id, sort_order)
);

CREATE TABLE checkpoints (
    mission_id text PRIMARY KEY REFERENCES missions (mission_id),
    kind text NOT NULL CHECK (kind IN ('action', 'result', 'state')),
    action_label text,
    suggested_sql text,
    expected_sql text,
    precondition_sql text,
    requires_player_parameter boolean NOT NULL DEFAULT false,
    requires_lift_range boolean NOT NULL DEFAULT false,
    CHECK ((kind = 'result') = (expected_sql IS NOT NULL))
);

CREATE TABLE anchors (
    mission_id text PRIMARY KEY REFERENCES missions (mission_id),
    source text NOT NULL,
    asset_id text NOT NULL
);

CREATE TABLE unlocks (
    mission_id text PRIMARY KEY REFERENCES missions (mission_id),
    unlocks_mission_id text NOT NULL UNIQUE REFERENCES missions (mission_id)
);
