-- Run once in the Indie Clash project before deploying the badge feature.
BEGIN;
SET LOCAL lock_timeout = '5s';

-- Keep the badge separate from paid links, order history and free claims.
ALTER TABLE public.shipandbattle_products
  ADD COLUMN IF NOT EXISTS shipandbattle_verified_badge boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.shipandbattle_guard_badge()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF current_user <> 'service_role' THEN NEW.shipandbattle_verified_badge := false; END IF;
  ELSIF NEW.shipandbattle_url IS DISTINCT FROM OLD.shipandbattle_url THEN
    NEW.shipandbattle_verified_badge := false;
  ELSIF current_user <> 'service_role' THEN
    NEW.shipandbattle_verified_badge := OLD.shipandbattle_verified_badge;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.shipandbattle_guard_badge() FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE TRIGGER shipandbattle_guard_badge
BEFORE INSERT OR UPDATE OF shipandbattle_url, shipandbattle_verified_badge ON public.shipandbattle_products
FOR EACH ROW EXECUTE FUNCTION public.shipandbattle_guard_badge();

DO $migration$
DECLARE
  definition text := rtrim(pg_get_viewdef('public.shipandbattle_public_products'::regclass, true), E'; \n');
BEGIN
  IF NOT EXISTS (SELECT FROM pg_attribute WHERE attrelid = 'public.shipandbattle_public_products'::regclass
    AND attname = 'shipandbattle_verified_badge' AND NOT attisdropped) THEN
    EXECUTE format('CREATE OR REPLACE VIEW public.shipandbattle_public_products WITH (security_barrier=true, security_invoker=false)
      AS SELECT v.*, p.shipandbattle_verified_badge FROM (%s) v
      JOIN public.shipandbattle_products p ON p.shipandbattle_id = v.shipandbattle_id', definition);
  END IF;
END;
$migration$;

-- One private row per maker. The server only releases the random proof after
-- a successful render. The publish endpoint always renders again.
CREATE TABLE IF NOT EXISTS public.shipandbattle_badge_checks (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  url_hash text NOT NULL,
  proof uuid NOT NULL,
  rechecked_at timestamptz NOT NULL DEFAULT '-infinity',
  started_at timestamptz NOT NULL
);
ALTER TABLE public.shipandbattle_badge_checks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.shipandbattle_badge_checks FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.shipandbattle_badge_checks TO service_role;
CREATE OR REPLACE FUNCTION public.shipandbattle_begin_badge_check(p_user_id uuid, p_url_hash text)
RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = pg_catalog AS $$
  INSERT INTO public.shipandbattle_badge_checks AS b (user_id,url_hash,proof,started_at)
  VALUES (p_user_id,p_url_hash,gen_random_uuid(),now())
  ON CONFLICT (user_id) DO UPDATE SET url_hash=excluded.url_hash, proof=excluded.proof, started_at=excluded.started_at, rechecked_at=excluded.rechecked_at
  WHERE b.started_at < now() - interval '15 seconds'
  RETURNING proof;
$$;
REVOKE ALL ON FUNCTION public.shipandbattle_begin_badge_check(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.shipandbattle_begin_badge_check(uuid,text) TO service_role;
NOTIFY pgrst, 'reload schema';
COMMIT;
