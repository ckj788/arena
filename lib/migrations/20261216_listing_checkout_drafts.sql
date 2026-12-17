-- Private, short-lived snapshots for automatic $5.99 publication even if
-- the buyer closes Stripe before returning. No changes to existing orders.
BEGIN;
CREATE TABLE IF NOT EXISTS public.shipandbattle_listing_checkout_drafts (
  order_id uuid NOT NULL,
  livemode boolean NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product jsonb NOT NULL CHECK (jsonb_typeof(product) = 'object'),
  product_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (order_id, livemode)
);
ALTER TABLE public.shipandbattle_listing_checkout_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.shipandbattle_listing_checkout_drafts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.shipandbattle_listing_checkout_drafts TO service_role;
CREATE INDEX IF NOT EXISTS shipandbattle_listing_checkout_drafts_created
  ON public.shipandbattle_listing_checkout_drafts (created_at);
COMMIT;
