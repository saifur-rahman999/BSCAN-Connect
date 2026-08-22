-- Normalize every existing address after the collision check so the unique
-- constraint enforces the same canonical value used by registration and sign-in.
UPDATE "User"
SET "email" = LOWER(TRIM("email"));
