-- Both features are gone, and room modes existed only to gate them.
DROP TABLE IF EXISTS "fingerprints";
DROP TABLE IF EXISTS "snippets";

ALTER TABLE "rooms" DROP COLUMN IF EXISTS "mode";
DROP TYPE IF EXISTS "RoomMode";
