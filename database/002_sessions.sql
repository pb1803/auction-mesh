-- AuctionMesh persistent sessions and room state; additive migration.
BEGIN;
ALTER TABLE rooms
 ADD COLUMN IF NOT EXISTS active_player_id UUID,
 ADD COLUMN IF NOT EXISTS leader_team_id UUID,
 ADD COLUMN IF NOT EXISTS leading_bid BIGINT NOT NULL DEFAULT 0 CHECK (leading_bid >= 0);
ALTER TABLE players
 ADD COLUMN IF NOT EXISTS auctioned BOOLEAN NOT NULL DEFAULT FALSE,
 ADD COLUMN IF NOT EXISTS performance_score INTEGER NOT NULL DEFAULT 50 CHECK (performance_score BETWEEN 0 AND 100);
CREATE TABLE IF NOT EXISTS member_sessions (
  token_hash CHAR(64) PRIMARY KEY,
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + INTERVAL '7 days')
);
CREATE INDEX IF NOT EXISTS idx_member_sessions_room ON member_sessions(room_id, user_id);
CREATE TABLE IF NOT EXISTS ws_tickets (
  token_hash CHAR(64) PRIMARY KEY,
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + INTERVAL '60 seconds')
);
CREATE INDEX IF NOT EXISTS idx_ws_tickets_expiry ON ws_tickets(expires_at);
COMMIT;
