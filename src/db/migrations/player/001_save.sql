CREATE TABLE save_meta (
  version integer PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE progress (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  current_floor text NOT NULL,
  completed text[] NOT NULL DEFAULT '{}'
);
CREATE TABLE resume (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  reset_pending boolean NOT NULL DEFAULT false
);
