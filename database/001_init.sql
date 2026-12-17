-- Apply with a direct Neon Postgres connection, inside a migration transaction.
BEGIN;
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  display_name TEXT NOT NULL CHECK (length(display_name) BETWEEN 2 AND 80),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS rooms (
  id UUID PRIMARY KEY,
  room_code VARCHAR(12) UNIQUE NOT NULL,
  host_user_id UUID NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'lobby' CHECK (status IN ('lobby','bidding','complete')),
  version BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS teams (
  id UUID PRIMARY KEY,
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  owner_user_id UUID NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,
  budget BIGINT NOT NULL CHECK (budget >= 0),
  UNIQUE(room_id,owner_user_id),
  UNIQUE(room_id,name),
  UNIQUE(room_id,id)
);
CREATE TABLE IF NOT EXISTS players (
  id UUID PRIMARY KEY,
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('batter','bowler','all_rounder','wicketkeeper')),
  base_price BIGINT NOT NULL CHECK (base_price > 0),
  sold_to_team_id UUID,
  sold_price BIGINT CHECK (sold_price IS NULL OR sold_price > 0),
  UNIQUE(room_id,id),
  FOREIGN KEY (room_id,sold_to_team_id) REFERENCES teams(room_id,id)
);
CREATE TABLE IF NOT EXISTS bids (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  player_id UUID NOT NULL,
  team_id UUID NOT NULL,
  amount BIGINT NOT NULL CHECK (amount > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (room_id,player_id) REFERENCES players(room_id,id),
  FOREIGN KEY (room_id,team_id) REFERENCES teams(room_id,id)
);
CREATE TABLE IF NOT EXISTS room_events (
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  seq BIGINT NOT NULL CHECK (seq > 0),
  kind TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(room_id,seq)
);
CREATE INDEX IF NOT EXISTS idx_room_events_since ON room_events(room_id,seq);
CREATE INDEX IF NOT EXISTS idx_bids_player_recent ON bids(player_id,created_at DESC);
COMMIT;
