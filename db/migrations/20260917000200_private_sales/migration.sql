CREATE TABLE commerce.private_sale_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES platform.tenants(id) ON DELETE CASCADE,
  sale_no varchar(50) NOT NULL,
  idempotency_key varchar(100) NOT NULL,
  request_fingerprint varchar(64) NOT NULL,
  intent_id uuid NOT NULL UNIQUE REFERENCES commerce.purchase_intents(id) ON DELETE RESTRICT,
  reservation_id uuid UNIQUE REFERENCES commerce.product_reservations(id) ON DELETE RESTRICT,
  product_id uuid NOT NULL UNIQUE REFERENCES commerce.products(id) ON DELETE RESTRICT,
  variant_id uuid NOT NULL REFERENCES commerce.product_variants(id) ON DELETE RESTRICT,
  customer_id uuid NOT NULL REFERENCES platform.customers(id) ON DELETE RESTRICT,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity = 1),
  display_price decimal(12,2) NOT NULL,
  product_snapshot jsonb NOT NULL,
  consumer_snapshot jsonb NOT NULL,
  operator_id uuid NOT NULL REFERENCES platform.admin_users(id) ON DELETE RESTRICT,
  operator_name varchar(100) NOT NULL,
  inventory_transaction_id bigint NOT NULL,
  closed_other_intent_count integer NOT NULL DEFAULT 0,
  declaration varchar(300) NOT NULL,
  note varchar(200),
  confirmed_at timestamptz(6) NOT NULL DEFAULT now(),
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT private_sale_receipts_tenant_sale_no_key UNIQUE (tenant_id, sale_no),
  CONSTRAINT private_sale_receipts_tenant_idempotency_key UNIQUE (tenant_id, idempotency_key)
);

CREATE INDEX private_sale_receipts_tenant_confirmed_at_idx ON commerce.private_sale_receipts(tenant_id, confirmed_at);
CREATE INDEX private_sale_receipts_tenant_operator_confirmed_at_idx ON commerce.private_sale_receipts(tenant_id, operator_id, confirmed_at);

ALTER TABLE commerce.private_sale_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.private_sale_receipts FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_private_sale_receipts ON commerce.private_sale_receipts
  USING (tenant_id = nullif(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = nullif(current_setting('app.current_tenant_id', true), '')::uuid);
