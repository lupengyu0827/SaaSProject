CREATE TABLE commerce.product_restocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES platform.tenants(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES commerce.products(id) ON DELETE CASCADE,
  variant_id uuid NOT NULL REFERENCES commerce.product_variants(id) ON DELETE RESTRICT,
  idempotency_key varchar(100) NOT NULL,
  request_fingerprint varchar(64) NOT NULL,
  action varchar(30) NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  total_cost_price decimal(12, 2),
  storage_location varchar(100),
  appraiser_employee_id uuid REFERENCES platform.admin_users(id) ON DELETE SET NULL,
  appraiser_name varchar(100),
  recycling_type_id uuid REFERENCES commerce.recycling_types(id) ON DELETE SET NULL,
  recycling_employee_id uuid REFERENCES platform.admin_users(id) ON DELETE SET NULL,
  recycling_employee_name varchar(100),
  recycling_notes varchar(250),
  recycled_at timestamptz(6),
  receipt_media_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  reason varchar(200),
  operator_id uuid NOT NULL,
  operator_name varchar(100),
  stocked_at timestamptz(6) NOT NULL DEFAULT now(),
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  updated_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT product_restocks_tenant_id_idempotency_key_key UNIQUE (tenant_id, idempotency_key)
);

CREATE INDEX product_restocks_tenant_id_product_id_stocked_at_idx
  ON commerce.product_restocks(tenant_id, product_id, stocked_at);
CREATE INDEX product_restocks_tenant_id_variant_id_stocked_at_idx
  ON commerce.product_restocks(tenant_id, variant_id, stocked_at);

ALTER TABLE commerce.product_restocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.product_restocks FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_product_restocks ON commerce.product_restocks
  USING (tenant_id = nullif(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = nullif(current_setting('app.current_tenant_id', true), '')::uuid);
