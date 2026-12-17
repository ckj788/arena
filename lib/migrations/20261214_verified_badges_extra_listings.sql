-- Run after 20261214_verified_badges.sql. Only affects future INSERTs.
BEGIN;
SET LOCAL lock_timeout = '5s';

DO $check$
BEGIN
  PERFORM shipandbattle_verified_badge FROM public.shipandbattle_products LIMIT 0;
  IF NOT EXISTS (
    SELECT FROM pg_trigger WHERE tgrelid = 'public.shipandbattle_products'::regclass
      AND tgfoid = 'public.shipandbattle_guard_badge()'::regprocedure
      AND tgenabled IN ('O', 'A')
  ) OR NOT EXISTS (
    SELECT FROM pg_trigger WHERE tgrelid = 'public.shipandbattle_products'::regclass
      AND tgfoid = 'public.shipandbattle_claim_publication_day()'::regprocedure
      AND tginitdeferred AND tgenabled IN ('O', 'A')
  ) THEN
    RAISE EXCEPTION 'Expected the badge guard and deferred publication trigger. Check migrations before continuing.';
  END IF;
END;
$check$;

CREATE OR REPLACE FUNCTION public.shipandbattle_claim_publication_day()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF EXISTS (SELECT FROM public.shipandbattle_launch_orders o
             WHERE o.product_id = NEW.shipandbattle_id AND o.user_id = NEW.shipandbattle_creator_uid
               AND o.status = 'paid' AND o.details_submitted_at IS NOT NULL)
     OR public.shipandbattle_has_listing_promote(NEW.shipandbattle_creator_uid) THEN
    RETURN NULL;
  END IF;

  -- The first organic listing consumes the allowance even with a badge.
  -- The unique claim serializes concurrent first submissions.
  INSERT INTO public.shipandbattle_free_listing_claims (user_id) VALUES (NEW.shipandbattle_creator_uid)
    ON CONFLICT DO NOTHING;
  IF NOT FOUND AND NEW.shipandbattle_verified_badge IS NOT TRUE THEN
    RAISE EXCEPTION 'Free listing already used.' USING ERRCODE = 'IC001';
  END IF;
  RETURN NULL;
END;
$$;

COMMIT;
