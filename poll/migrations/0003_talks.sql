-- Two talks share the worker (Nov 29): a run belongs to one talk ('tlv' = Tel Aviv, Nov 22; 'sl5con' = SL5Con, Dec 4).
-- Phones, current and open only take the active run's talk. Locked runs take no votes and no resets.
ALTER TABLE runs ADD COLUMN talk TEXT NOT NULL DEFAULT 'tlv';
ALTER TABLE runs ADD COLUMN locked INTEGER NOT NULL DEFAULT 0;
-- Every live run so far is Tel Aviv's (live: run 3 "PROD1" = the talk's data). Frozen.
UPDATE runs SET locked = 1 WHERE kind = 'live';
-- kv mirrors the active run's talk + locked (read with the rest of the state, no extra query per request)
INSERT INTO kv (k, v) VALUES ('talk', 'tlv') ON CONFLICT(k) DO NOTHING;
INSERT INTO kv (k, v) SELECT 'locked', CAST(locked AS TEXT) FROM runs WHERE id = (SELECT CAST(v AS INTEGER) FROM kv WHERE k = 'active_run')
  ON CONFLICT(k) DO UPDATE SET v = excluded.v;
INSERT INTO kv (k, v) VALUES ('locked', '0') ON CONFLICT(k) DO NOTHING;
