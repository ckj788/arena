-- Run after both 20261214 badge migrations. No product backfill.
BEGIN;
SET LOCAL lock_timeout = '5s';

-- started_at throttles attempts. Only a successful render sets verified_at.
ALTER TABLE public.shipandbattle_badge_checks
  ADD COLUMN IF NOT EXISTS verified_at timestamptz;

CREATE OR REPLACE FUNCTION public.shipandbattle_begin_badge_check(p_user_id uuid, p_url_hash text)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog AS $$
  INSERT INTO public.shipandbattle_badge_checks AS b (user_id,url_hash,proof,started_at)
  VALUES (p_user_id,p_url_hash,gen_random_uuid(),now())
  ON CONFLICT (user_id) DO UPDATE SET url_hash=excluded.url_hash, proof=excluded.proof,
    started_at=excluded.started_at, verified_at=NULL
  WHERE b.started_at < now() - interval '15 seconds'
  RETURNING proof;
$$;
REVOKE ALL ON FUNCTION public.shipandbattle_begin_badge_check(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.shipandbattle_begin_badge_check(uuid,text) TO service_role;

DO $mode$
BEGIN
  IF to_regtype('public.shipandbattle_link_mode') IS NULL THEN
    CREATE TYPE public.shipandbattle_link_mode AS ENUM ('auto', 'dofollow', 'nofollow');
  END IF;
END;
$mode$;

ALTER TABLE public.shipandbattle_products
  ADD COLUMN IF NOT EXISTS shipandbattle_badge_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS shipandbattle_link_mode public.shipandbattle_link_mode NOT NULL DEFAULT 'auto';
COMMENT ON COLUMN public.shipandbattle_products.shipandbattle_link_mode IS
  'Profile website only. auto follows paid and verified listings. Manual overrides do not change orders or listing eligibility.';

CREATE OR REPLACE FUNCTION public.shipandbattle_guard_badge()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.shipandbattle_link_mode := 'auto';
    IF current_user <> 'service_role' THEN
      NEW.shipandbattle_verified_badge := false;
      NEW.shipandbattle_badge_verified_at := NULL;
    END IF;
  ELSIF NEW.shipandbattle_url IS DISTINCT FROM OLD.shipandbattle_url THEN
    NEW.shipandbattle_verified_badge := false;
    NEW.shipandbattle_badge_verified_at := NULL;
    NEW.shipandbattle_link_mode := 'auto';
  ELSE
    NEW.shipandbattle_verified_badge := OLD.shipandbattle_verified_badge;
    NEW.shipandbattle_badge_verified_at := OLD.shipandbattle_badge_verified_at;
    IF NEW.shipandbattle_link_mode IS DISTINCT FROM OLD.shipandbattle_link_mode
       AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role') THEN
      RAISE EXCEPTION 'Only an administrator may change the website link mode.' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE OR REPLACE TRIGGER shipandbattle_guard_badge
BEFORE INSERT OR UPDATE OF shipandbattle_url, shipandbattle_verified_badge,
  shipandbattle_badge_verified_at, shipandbattle_link_mode ON public.shipandbattle_products
FOR EACH ROW EXECUTE FUNCTION public.shipandbattle_guard_badge();

-- Keep the existing projection and filters. Only expose the effective result.
DO $view$
DECLARE
  definition text := rtrim(pg_get_viewdef('public.shipandbattle_public_products'::regclass, true), E'; \n');
BEGIN
  IF NOT EXISTS (SELECT FROM pg_attribute WHERE attrelid = 'public.shipandbattle_public_products'::regclass
    AND attname = 'shipandbattle_website_dofollow' AND NOT attisdropped) THEN
    EXECUTE format($sql$
      CREATE OR REPLACE VIEW public.shipandbattle_public_products WITH (security_barrier=true, security_invoker=false)
      AS SELECT v.*, CASE p.shipandbattle_link_mode
        WHEN 'dofollow' THEN true WHEN 'nofollow' THEN false
        ELSE v.shipandbattle_paid_website_link IS TRUE OR v.shipandbattle_verified_badge IS TRUE
      END AS shipandbattle_website_dofollow
      FROM (%s) v JOIN public.shipandbattle_products p ON p.shipandbattle_id = v.shipandbattle_id
    $sql$, definition);
  END IF;
END;
$view$;
NOTIFY pgrst, 'reload schema';
COMMIT;
