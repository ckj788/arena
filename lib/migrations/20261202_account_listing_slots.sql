BEGIN;
SET LOCAL lock_timeout = '5s';
LOCK TABLE public.shipandbattle_products IN SHARE ROW EXCLUSIVE MODE;

ALTER TABLE public.shipandbattle_launch_orders DROP CONSTRAINT shipandbattle_launch_orders_plan_check;
ALTER TABLE public.shipandbattle_launch_orders ADD CONSTRAINT shipandbattle_launch_orders_plan_check
  CHECK (plan IN ('starter','growth','pro') OR (plan = 'slot' AND amount_total = 599));

-- Infer historical claims once. After installation the publication trigger
-- records them, even if an order or a product is subsequently archived.
DO $$
BEGIN
  IF to_regclass('public.shipandbattle_free_listing_claims') IS NULL THEN
    CREATE TABLE public.shipandbattle_free_listing_claims (
      user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
    );
    INSERT INTO public.shipandbattle_free_listing_claims (user_id)
    SELECT DISTINCT p.shipandbattle_creator_uid FROM public.shipandbattle_products p
    WHERE p.shipandbattle_creator_uid IS NOT NULL AND NOT EXISTS (
      SELECT FROM public.shipandbattle_launch_orders o WHERE o.product_id = p.shipandbattle_id
        AND o.user_id = p.shipandbattle_creator_uid AND o.status = 'paid'
        AND o.details_submitted_at IS NOT NULL AND o.created_at <= p.shipandbattle_submitted_at
    );
  END IF;
END;
$$;
ALTER TABLE public.shipandbattle_free_listing_claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.shipandbattle_free_listing_claims FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.shipandbattle_free_listing_claims TO service_role;

-- Account access survives an order being archived. Link benefits belong to
-- individual listings, including when the account has unlimited free uploads.
CREATE TABLE IF NOT EXISTS public.shipandbattle_promote_accounts (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS public.shipandbattle_paid_profile_links (
  product_id text PRIMARY KEY REFERENCES public.shipandbattle_products(shipandbattle_id) ON DELETE CASCADE
);
ALTER TABLE public.shipandbattle_promote_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipandbattle_paid_profile_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.shipandbattle_promote_accounts, public.shipandbattle_paid_profile_links FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.shipandbattle_grant_listing_benefits()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF NEW.plan IN ('starter','growth','pro') THEN
    INSERT INTO public.shipandbattle_promote_accounts VALUES (NEW.user_id) ON CONFLICT DO NOTHING;
  END IF;
  IF NEW.details_submitted_at IS NOT NULL AND NEW.product_id IS NOT NULL THEN
    INSERT INTO public.shipandbattle_paid_profile_links VALUES (NEW.product_id) ON CONFLICT DO NOTHING;
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.shipandbattle_grant_listing_benefits() FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE TRIGGER shipandbattle_grant_listing_benefits
AFTER INSERT OR UPDATE OF status, details_submitted_at, product_id ON public.shipandbattle_launch_orders
FOR EACH ROW WHEN (NEW.livemode AND NEW.status = 'paid')
EXECUTE FUNCTION public.shipandbattle_grant_listing_benefits();

INSERT INTO public.shipandbattle_promote_accounts
SELECT DISTINCT user_id FROM public.shipandbattle_launch_orders
WHERE livemode AND status = 'paid' AND plan IN ('starter','growth','pro') ON CONFLICT DO NOTHING;
INSERT INTO public.shipandbattle_paid_profile_links
SELECT DISTINCT product_id FROM public.shipandbattle_launch_orders
WHERE livemode AND status = 'paid' AND details_submitted_at IS NOT NULL AND product_id IS NOT NULL ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.shipandbattle_listing_requires_payment(p_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT EXISTS (SELECT FROM public.shipandbattle_free_listing_claims WHERE user_id = p_user_id)
     AND NOT EXISTS (SELECT FROM public.shipandbattle_promote_accounts WHERE user_id = p_user_id);
$$;
REVOKE ALL ON FUNCTION public.shipandbattle_listing_requires_payment(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.shipandbattle_listing_requires_payment(uuid) TO service_role;

-- Replace just the value of the existing paid-link column and retain the
-- public view's complete projection, visibility conditions and privileges.
DO $$
DECLARE
  definition text := rtrim(pg_get_viewdef('public.shipandbattle_public_products'::regclass, true), E'; \n');
  projection text;
BEGIN
  IF strpos(definition, 'shipandbattle_paid_profile_links') = 0 THEN
    SELECT string_agg(CASE WHEN attname = 'shipandbattle_paid_website_link' THEN
      'EXISTS (SELECT FROM public.shipandbattle_paid_profile_links l WHERE l.product_id = p.shipandbattle_id) AS shipandbattle_paid_website_link'
      ELSE format('p.%I', attname) END, ', ' ORDER BY attnum)
    INTO projection FROM pg_attribute
    WHERE attrelid = 'public.shipandbattle_public_products'::regclass AND attnum > 0 AND NOT attisdropped;
    EXECUTE format('CREATE OR REPLACE VIEW public.shipandbattle_public_products WITH (security_barrier=true,security_invoker=false) AS SELECT %s FROM (%s) p', projection, definition);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.shipandbattle_claim_publication_day()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF EXISTS (SELECT FROM public.shipandbattle_launch_orders o
             WHERE o.product_id = NEW.shipandbattle_id AND o.user_id = NEW.shipandbattle_creator_uid
               AND o.status = 'paid' AND o.details_submitted_at IS NOT NULL) THEN
    RETURN NULL;
  END IF;
  IF EXISTS (SELECT FROM public.shipandbattle_promote_accounts WHERE user_id = NEW.shipandbattle_creator_uid) THEN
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

DROP TRIGGER shipandbattle_queue_confirmation ON public.shipandbattle_launch_orders;
CREATE TRIGGER shipandbattle_queue_confirmation AFTER UPDATE ON public.shipandbattle_launch_orders
FOR EACH ROW WHEN (NEW.plan <> 'slot' AND OLD.details_submitted_at IS NULL
  AND NEW.details_submitted_at IS NOT NULL AND NEW.status = 'paid')
EXECUTE FUNCTION public.shipandbattle_queue_confirmation_email();

CREATE OR REPLACE FUNCTION public.shipandbattle_submit_launch_product(
  p_order_id uuid, p_user_id uuid, p_livemode boolean,
  p_product jsonb, p_service_details jsonb, p_profile jsonb
) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  o public.shipandbattle_launch_orders%ROWTYPE;
  profile public.shipandbattle_products%ROWTYPE;
  domain text;
  existing_id text;
  existing_owner uuid;
  base_slug text;
  published_id text;
BEGIN
  SELECT * INTO o FROM public.shipandbattle_launch_orders
    WHERE id = p_order_id AND user_id = p_user_id AND livemode = p_livemode FOR UPDATE;
  IF NOT FOUND OR o.status <> 'paid' THEN
    RAISE EXCEPTION 'Paid order not found' USING ERRCODE = 'P0002';
  END IF;
  IF o.product_id IS NOT NULL AND o.details_submitted_at IS NOT NULL THEN RETURN o.product_id; END IF;

  profile := jsonb_populate_record(NULL::public.shipandbattle_products, p_profile);
  IF profile.shipandbattle_creator_uid IS DISTINCT FROM p_user_id
    OR profile.shipandbattle_url IS DISTINCT FROM p_product->>'url'
    OR nullif(profile.shipandbattle_id, '') IS NULL THEN
    RAISE EXCEPTION 'Invalid product ownership' USING ERRCODE = '22023';
  END IF;
  domain := public.shipandbattle_product_domain_key(profile.shipandbattle_url);
  IF domain IS NULL THEN RAISE EXCEPTION 'Invalid product domain' USING ERRCODE = '22023'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(domain, 71919));
  SELECT shipandbattle_id, shipandbattle_creator_uid INTO existing_id, existing_owner
    FROM public.shipandbattle_products
    WHERE public.shipandbattle_product_domain_key(shipandbattle_url) = domain
    ORDER BY shipandbattle_submitted_at, shipandbattle_id LIMIT 1;
  IF FOUND THEN
    IF existing_owner IS DISTINCT FROM p_user_id THEN
      RAISE EXCEPTION 'This website is already listed under another account' USING ERRCODE = '42501';
    END IF;
    IF o.plan = 'slot' THEN
      RAISE EXCEPTION 'Product already listed' USING ERRCODE = 'IC002';
    END IF;
    published_id := existing_id;
  ELSE
    base_slug := profile.shipandbattle_id;
    FOR attempt IN 0..9 LOOP
      INSERT INTO public.shipandbattle_products (
        shipandbattle_id, shipandbattle_title, shipandbattle_tagline, shipandbattle_url,
        shipandbattle_maker_name, shipandbattle_maker_twitter, shipandbattle_maker_avatar,
        shipandbattle_logo, shipandbattle_screenshot, shipandbattle_screenshots,
        shipandbattle_submitted_at, shipandbattle_queue_status, shipandbattle_votes_count,
        shipandbattle_creator_uid, shipandbattle_creator_username, shipandbattle_arena_enqueued,
        shipandbattle_description, shipandbattle_category, shipandbattle_pricing_model,
        shipandbattle_pricing_details, shipandbattle_platforms, shipandbattle_target_audience,
        shipandbattle_maker_story, shipandbattle_feedback_request, shipandbattle_published_at,
        shipandbattle_updated_at, shipandbattle_qualified_impressions,
        shipandbattle_exposure_status, shipandbattle_moderation_status, shipandbattle_link_trust
      ) VALUES (
        profile.shipandbattle_id, profile.shipandbattle_title, profile.shipandbattle_tagline, profile.shipandbattle_url,
        profile.shipandbattle_maker_name, profile.shipandbattle_maker_twitter, profile.shipandbattle_maker_avatar,
        profile.shipandbattle_logo, profile.shipandbattle_screenshot, profile.shipandbattle_screenshots,
        profile.shipandbattle_submitted_at, 'waiting', 0,
        p_user_id, profile.shipandbattle_creator_username, false,
        profile.shipandbattle_description, profile.shipandbattle_category, profile.shipandbattle_pricing_model,
        profile.shipandbattle_pricing_details, profile.shipandbattle_platforms, profile.shipandbattle_target_audience,
        profile.shipandbattle_maker_story, profile.shipandbattle_feedback_request, profile.shipandbattle_published_at,
        profile.shipandbattle_updated_at, 0, 'new', 'unreviewed', 'ugc'
      ) ON CONFLICT (shipandbattle_id) DO NOTHING RETURNING shipandbattle_id INTO published_id;
      EXIT WHEN published_id IS NOT NULL;
      profile.shipandbattle_id := base_slug || '-' || substr(gen_random_uuid()::text, 1, 6);
    END LOOP;
    IF published_id IS NULL THEN RAISE EXCEPTION 'Could not allocate product URL'; END IF;
  END IF;

  UPDATE public.shipandbattle_launch_orders SET
    product_id = published_id, product = p_product, service_details = p_service_details,
    details_submitted_at = coalesce(details_submitted_at, now()) WHERE id = p_order_id;
  RETURN published_id;
END;
$$;
REVOKE ALL ON FUNCTION public.shipandbattle_submit_launch_product(uuid,uuid,boolean,jsonb,jsonb,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.shipandbattle_submit_launch_product(uuid,uuid,boolean,jsonb,jsonb,jsonb) TO service_role;
CREATE OR REPLACE FUNCTION public.shipandbattle_consume_rate_limit(p_action TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id UUID := auth.uid();
  v_window INTERVAL;
  v_limit INTEGER;
  v_window_start TIMESTAMPTZ;
  v_count INTEGER;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'authentication required' USING ERRCODE = '28000';
  END IF;

  IF p_action = 'product_submit' AND EXISTS (SELECT FROM public.shipandbattle_promote_accounts WHERE user_id = v_user_id) THEN
    RETURN;
  END IF;

  CASE p_action
    WHEN 'logo'           THEN v_window := INTERVAL '1 day';  v_limit := 10;
    WHEN 'product_submit' THEN v_window := INTERVAL '1 hour'; v_limit := 20;
    WHEN 'product_update' THEN v_window := INTERVAL '1 hour'; v_limit := 20;
    WHEN 'queue'          THEN v_window := INTERVAL '1 hour'; v_limit := 10;
    WHEN 'settle'         THEN v_window := INTERVAL '1 hour'; v_limit := 30;
    WHEN 'vote'           THEN v_window := INTERVAL '1 hour'; v_limit := 60;
    ELSE
      RAISE EXCEPTION 'unsupported rate-limit action' USING ERRCODE = '22023';
  END CASE;

  v_window_start := date_bin(v_window, clock_timestamp(), TIMESTAMPTZ '2001-01-01 00:00:00+00');

  INSERT INTO public.shipandbattle_rate_limits (
    shipandbattle_user_id,
    shipandbattle_action,
    shipandbattle_window_started_at,
    shipandbattle_request_count
  ) VALUES (v_user_id, p_action, v_window_start, 1)
  ON CONFLICT (
    shipandbattle_user_id,
    shipandbattle_action,
    shipandbattle_window_started_at
  ) DO UPDATE
    SET shipandbattle_request_count = public.shipandbattle_rate_limits.shipandbattle_request_count + 1
    WHERE public.shipandbattle_rate_limits.shipandbattle_request_count < v_limit
  RETURNING shipandbattle_request_count INTO v_count;

  IF v_count IS NULL THEN
    RAISE EXCEPTION 'rate limit exceeded' USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM public.shipandbattle_rate_limits
  WHERE shipandbattle_user_id = v_user_id
    AND shipandbattle_window_started_at < clock_timestamp() - INTERVAL '2 days';
END;
$function$;
REVOKE ALL ON FUNCTION public.shipandbattle_consume_rate_limit(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shipandbattle_consume_rate_limit(text) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
