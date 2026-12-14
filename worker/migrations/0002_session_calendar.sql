-- Keep the authored timestamps. The Worker projects verified intervals to UTC
-- milliseconds, including offsets and fractions that SQLite parses differently.
ALTER TABLE entities ADD COLUMN start_ms INTEGER;
ALTER TABLE entities ADD COLUMN end_ms INTEGER;

-- All session puts (including moves) use INSERT OR REPLACE. Check each one
-- inside the batch, after any earlier cancellations and before replacing its row.
-- Only the numeric projection of a legacy row is populated with UPDATE.
CREATE TRIGGER guard_confirmed_session
BEFORE INSERT ON entities
WHEN NEW.kind = 'session' AND NEW.state = 'confirmed'
BEGIN
  SELECT RAISE(ABORT, '[agely-invalid-session-time]')
    WHERE typeof(NEW.start_ms) <> 'integer' OR typeof(NEW.end_ms) <> 'integer'
       OR NEW.end_ms - NEW.start_ms NOT BETWEEN 900000 AND 7200000
       OR (NEW.end_ms - NEW.start_ms) % 900000 <> 0;

  -- An unreadable pre-migration booking must not silently free its slot.
  SELECT RAISE(ABORT, '[agely-calendar-unverified]')
    WHERE EXISTS (
      SELECT 1 FROM entities
      WHERE kind = 'session' AND expert_id = NEW.expert_id AND state = 'confirmed'
        AND id <> NEW.id AND (start_ms IS NULL OR end_ms IS NULL)
    );

  SELECT RAISE(ABORT, '[agely-time-taken]')
    WHERE EXISTS (
      SELECT 1 FROM entities
      WHERE kind = 'session' AND expert_id = NEW.expert_id AND state = 'confirmed'
        AND id <> NEW.id AND start_ms < NEW.end_ms AND NEW.start_ms < end_ms
    );
END;
