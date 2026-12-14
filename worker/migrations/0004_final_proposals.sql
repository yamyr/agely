-- Older clients send plain puts and deletes. Only a proposal that is
-- still waiting in both representations may be replaced or removed.
CREATE VIEW final_proposals AS
  SELECT id FROM entities
  WHERE kind = 'proposal'
    AND (state IS NOT 'waiting'
         OR CASE WHEN json_valid(data) THEN json_extract(data, '$.state') END IS NOT 'waiting');

-- Check before INSERT OR REPLACE discards the old row. Even a replay of
-- the same decision may carry a different session and payment in the batch.
CREATE TRIGGER prevent_proposal_replacement
BEFORE INSERT ON entities
WHEN NEW.kind = 'proposal' AND EXISTS (SELECT 1 FROM final_proposals WHERE id = NEW.id)
BEGIN
  SELECT RAISE(ABORT, '[agely-not-waiting]');
END;

CREATE TRIGGER prevent_decided_proposal_removal
BEFORE DELETE ON entities
WHEN OLD.kind = 'proposal' AND EXISTS (SELECT 1 FROM final_proposals WHERE id = OLD.id)
BEGIN
  SELECT RAISE(ABORT, '[agely-not-waiting]');
END;
