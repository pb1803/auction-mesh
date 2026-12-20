-- Realtime coordination enhancements. Additive and safe for running legacy servers.
BEGIN;
ALTER TABLE rooms
  ADD COLUMN IF NOT EXISTS lot_deadline TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_rooms_expiring_lots
  ON rooms(lot_deadline)
  WHERE status='bidding' AND lot_deadline IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_players_room_owner
  ON players(room_id,sold_to_team_id);
CREATE INDEX IF NOT EXISTS idx_bids_room_player_sequence
  ON bids(room_id,player_id,id DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON member_sessions(expires_at);

CREATE TABLE IF NOT EXISTS bid_requests (
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  token_hash CHAR(64) NOT NULL REFERENCES member_sessions(token_hash) ON DELETE CASCADE,
  request_key VARCHAR(80) NOT NULL CHECK(length(request_key)>0),
  amount BIGINT NOT NULL CHECK(amount>0),
  accepted_version BIGINT NOT NULL CHECK(accepted_version>0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY(room_id,token_hash,request_key)
);
CREATE INDEX IF NOT EXISTS idx_bid_requests_age ON bid_requests(created_at);
COMMIT;
