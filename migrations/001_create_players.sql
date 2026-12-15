CREATE TABLE IF NOT EXISTS kor_players (
  id uuid PRIMARY KEY,
  state jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS kor_players_updated_at_idx
  ON kor_players (updated_at);

-- The app stores each player's demo account, inventory, bonuses and active game
-- in one JSONB document. Move high-volume ledger/history data to normalized
-- tables before production launch.
