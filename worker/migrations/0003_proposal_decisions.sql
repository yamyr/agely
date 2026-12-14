-- A decision is conditional. A plain UPDATE matching zero rows would still
-- let D1 commit the rest of the batch, including its session and payment.
CREATE VIEW proposal_decisions AS
  SELECT id, data, updated_at FROM entities WHERE kind = 'proposal';

CREATE TRIGGER guard_waiting_proposal
INSTEAD OF INSERT ON proposal_decisions
BEGIN
  -- Compare the original fields in a fixed order, independent of JSON key
  -- order. Keep the start text verbatim so a bad date can still be declined.
  SELECT RAISE(ABORT, '[agely-not-waiting]')
    WHERE NOT EXISTS (
      SELECT 1 FROM entities
      WHERE kind = 'proposal' AND id = NEW.id AND state = 'waiting'
        AND json_valid(data) AND json_extract(data, '$.state') = 'waiting'
        AND json_extract(data, '$.id') = NEW.id
        AND json_extract(NEW.data, '$.id') = NEW.id
        AND json_extract(NEW.data, '$.state') IN ('accepted', 'withdrawn', 'declined', 'unavailable')
        AND json_extract(data,     '$.buyerId', '$.expertId', '$.briefId', '$.units', '$.pricePerUnit', '$.startsAt')
          = json_extract(NEW.data, '$.buyerId', '$.expertId', '$.briefId', '$.units', '$.pricePerUnit', '$.startsAt')
    );

  UPDATE entities
     SET state = json_extract(NEW.data, '$.state'),
         data = json_set(data, '$.state', json_extract(NEW.data, '$.state')),
         updated_at = NEW.updated_at
   WHERE kind = 'proposal' AND id = NEW.id;
END;
