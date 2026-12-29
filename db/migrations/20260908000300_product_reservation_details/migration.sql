ALTER TABLE commerce.product_reservations
  ADD COLUMN salesperson_id uuid,
  ADD COLUMN salesperson_name varchar(100),
  ADD COLUMN expected_deal_amount decimal(12, 2),
  ADD COLUMN delivery_address varchar(500),
  ADD COLUMN receipt_media_ids jsonb NOT NULL DEFAULT '[]'::jsonb;
