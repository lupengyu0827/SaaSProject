ALTER TABLE "platform"."tenants"
  ADD COLUMN "public_store_code" VARCHAR(32);

UPDATE "platform"."tenants"
SET "public_store_code" = 's_' || substr(replace("id"::text, '-', ''), 1, 16)
WHERE "public_store_code" IS NULL;

ALTER TABLE "platform"."tenants"
  ALTER COLUMN "public_store_code" SET NOT NULL,
  ALTER COLUMN "public_store_code"
    SET DEFAULT ('s_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 16));

CREATE UNIQUE INDEX "tenants_public_store_code_key"
  ON "platform"."tenants"("public_store_code");
