CREATE TABLE commerce.store_contact_profiles (
  tenant_id uuid PRIMARY KEY REFERENCES platform.tenants(id) ON DELETE CASCADE,
  wechat_id varchar(64) NOT NULL,
  qr_media_asset_id uuid NOT NULL UNIQUE REFERENCES shared.media_assets(id) ON DELETE RESTRICT,
  enabled boolean NOT NULL DEFAULT true,
  updated_by uuid NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  updated_at timestamptz(6) NOT NULL DEFAULT now()
);

CREATE TABLE commerce.purchase_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES platform.tenants(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES platform.customers(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES commerce.products(id) ON DELETE RESTRICT,
  variant_id uuid NOT NULL REFERENCES commerce.product_variants(id) ON DELETE RESTRICT,
  idempotency_key varchar(100) NOT NULL,
  dedupe_window_start timestamptz(6) NOT NULL,
  source varchar(30) NOT NULL,
  display_price decimal(12, 2) NOT NULL,
  product_name varchar(200) NOT NULL,
  product_code varchar(50) NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'new',
  duplicate_hit_count integer NOT NULL DEFAULT 0,
  status_history jsonb NOT NULL DEFAULT '[]'::jsonb,
  status_reason varchar(200),
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  updated_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT purchase_intents_tenant_customer_variant_window_key UNIQUE (tenant_id, customer_id, variant_id, dedupe_window_start),
  CONSTRAINT purchase_intents_tenant_customer_idempotency_variant_key UNIQUE (tenant_id, customer_id, idempotency_key, variant_id)
);

CREATE INDEX purchase_intents_tenant_status_created_at_idx ON commerce.purchase_intents(tenant_id, status, created_at);
CREATE INDEX purchase_intents_tenant_product_idx ON commerce.purchase_intents(tenant_id, product_id);

ALTER TABLE commerce.store_contact_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.store_contact_profiles FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_store_contact_profiles ON commerce.store_contact_profiles
  USING (tenant_id = nullif(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = nullif(current_setting('app.current_tenant_id', true), '')::uuid);

ALTER TABLE commerce.purchase_intents ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.purchase_intents FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_purchase_intents ON commerce.purchase_intents
  USING (tenant_id = nullif(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = nullif(current_setting('app.current_tenant_id', true), '')::uuid);
