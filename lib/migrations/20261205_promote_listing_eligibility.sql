BEGIN;

-- Live grants survive order archival. Local test grants last only while the
-- paid sandbox order exists and apply only to server-marked test requests.
CREATE OR REPLACE FUNCTION public.shipandbattle_has_listing_promote(p_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT EXISTS (SELECT FROM public.shipandbattle_promote_accounts WHERE user_id = p_user_id)
    OR (
      current_setting('role', true) = 'service_role'
      AND nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-indieclash-listing-mode' = 'test'
      AND EXISTS (SELECT FROM public.shipandbattle_launch_orders
                  WHERE user_id = p_user_id AND NOT livemode AND status = 'paid'
                    AND plan IN ('starter', 'growth', 'pro'))
    ) IS TRUE;
$$;
REVOKE ALL ON FUNCTION public.shipandbattle_has_listing_promote(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.shipandbattle_listing_requires_payment(p_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT EXISTS (SELECT FROM public.shipandbattle_free_listing_claims WHERE user_id = p_user_id)
     AND NOT public.shipandbattle_has_listing_promote(p_user_id);
$$;

CREATE OR REPLACE FUNCTION public.shipandbattle_claim_publication_day()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF EXISTS (SELECT FROM public.shipandbattle_launch_orders o
             WHERE o.product_id = NEW.shipandbattle_id AND o.user_id = NEW.shipandbattle_creator_uid
               AND o.status = 'paid' AND o.details_submitted_at IS NOT NULL)
     OR public.shipandbattle_has_listing_promote(NEW.shipandbattle_creator_uid) THEN
    RETURN NULL;
  END IF;
  INSERT INTO public.shipandbattle_free_listing_claims VALUES (NEW.shipandbattle_creator_uid)
    ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Free listing already used.' USING ERRCODE = 'IC001';
  END IF;
  RETURN NULL;
END;
$$;

COMMIT;
