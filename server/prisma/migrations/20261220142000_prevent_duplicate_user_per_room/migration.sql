-- Database-level guard preventing the same userId from occupying two seats in a room
-- for all new inserts/updates, while preserving existing historical game room records.
CREATE OR REPLACE FUNCTION "prevent_duplicate_user_per_room"()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW."userId" IS NOT NULL THEN
    IF EXISTS (
      SELECT 1
      FROM "GamePlayer" gp
      WHERE gp."roomId" = NEW."roomId"
        AND gp."userId" = NEW."userId"
        AND gp."id" <> NEW."id"
    ) THEN
      RAISE EXCEPTION 'Duplicate userId % in room %', NEW."userId", NEW."roomId"
        USING ERRCODE = '23505';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_prevent_duplicate_user_per_room" ON "GamePlayer";
CREATE TRIGGER "trg_prevent_duplicate_user_per_room"
  BEFORE INSERT OR UPDATE ON "GamePlayer"
  FOR EACH ROW
  EXECUTE FUNCTION "prevent_duplicate_user_per_room"();
