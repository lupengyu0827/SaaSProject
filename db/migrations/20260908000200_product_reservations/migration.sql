CREATE TABLE "commerce"."product_reservations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "reservation_no" VARCHAR(50) NOT NULL,
  "idempotency_key" VARCHAR(100) NOT NULL,
  "request_fingerprint" VARCHAR(64) NOT NULL,
  "product_id" UUID NOT NULL,
  "variant_id" UUID NOT NULL,
  "quantity" INTEGER NOT NULL,
  "status" VARCHAR(20) NOT NULL DEFAULT 'active',
  "locked_by" UUID NOT NULL,
  "locked_by_name" VARCHAR(100),
  "locked_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expires_at" TIMESTAMPTZ(6),
  "customer_snapshot" JSONB,
  "reason" VARCHAR(200),
  "deposit_declared_amount" DECIMAL(12,2),
  "deposit_status" VARCHAR(20),
  "expected_deal_at" TIMESTAMPTZ(6),
  "converted_intent_id" UUID,
  "converted_order_id" UUID,
  "canceled_at" TIMESTAMPTZ(6),
  "canceled_by" UUID,
  "cancel_reason" VARCHAR(200),
  "version" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "product_reservations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "product_reservations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "platform"."tenants"("id") ON DELETE CASCADE,
  CONSTRAINT "product_reservations_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "commerce"."products"("id") ON DELETE RESTRICT,
  CONSTRAINT "product_reservations_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "commerce"."product_variants"("id") ON DELETE RESTRICT
);

CREATE UNIQUE INDEX "product_reservations_tenant_id_reservation_no_key" ON "commerce"."product_reservations"("tenant_id", "reservation_no");
CREATE UNIQUE INDEX "product_reservations_tenant_id_idempotency_key_key" ON "commerce"."product_reservations"("tenant_id", "idempotency_key");
CREATE INDEX "product_reservations_tenant_id_status_locked_at_idx" ON "commerce"."product_reservations"("tenant_id", "status", "locked_at");
CREATE INDEX "product_reservations_tenant_id_locked_by_status_idx" ON "commerce"."product_reservations"("tenant_id", "locked_by", "status");
CREATE INDEX "product_reservations_tenant_id_expires_at_status_idx" ON "commerce"."product_reservations"("tenant_id", "expires_at", "status");
CREATE INDEX "product_reservations_tenant_id_product_id_status_idx" ON "commerce"."product_reservations"("tenant_id", "product_id", "status");

ALTER TABLE "commerce"."product_reservations" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "product_reservations_tenant_isolation" ON "commerce"."product_reservations"
USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
