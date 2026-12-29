CREATE TABLE commerce.cart_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES platform.tenants(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES platform.customers(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES commerce.products(id) ON DELETE CASCADE,
  variant_id uuid NOT NULL REFERENCES commerce.product_variants(id) ON DELETE CASCADE,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity = 1),
  selected boolean NOT NULL DEFAULT true,
  unit_price_snapshot decimal(12, 2) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  updated_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT cart_items_tenant_customer_variant_key UNIQUE (tenant_id, customer_id, variant_id)
);

CREATE INDEX cart_items_tenant_customer_updated_at_idx
  ON commerce.cart_items(tenant_id, customer_id, updated_at);
CREATE INDEX cart_items_tenant_product_idx
  ON commerce.cart_items(tenant_id, product_id);

ALTER TABLE commerce.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.cart_items FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation_cart_items ON commerce.cart_items
  USING (tenant_id = nullif(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = nullif(current_setting('app.current_tenant_id', true), '')::uuid);
