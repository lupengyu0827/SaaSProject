ALTER TABLE "platform"."customers"
ADD COLUMN "phone_number" VARCHAR(32),
ADD COLUMN "phone_country_code" VARCHAR(8),
ADD COLUMN "phone_bound_at" TIMESTAMPTZ(6);

CREATE INDEX "customers_tenant_id_phone_number_idx"
ON "platform"."customers"("tenant_id", "phone_number");
