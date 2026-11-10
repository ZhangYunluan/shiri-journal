-- Anonymous usage metrics only. Run once in CloudBase PostgreSQL SQL editor.
-- Counters are keyed by an HMAC digest of the account id (set SHIRI_METRIC_SALT on
-- shiri-telemetry), so they remain deduplicatable per account without being reversible.
CREATE TABLE IF NOT EXISTS public.shiri_metrics_counts(
  h text NOT NULL,
  d date NOT NULL,
  n text NOT NULL,
  c bigint NOT NULL DEFAULT 0,
  v text NOT NULL DEFAULT '',
  t timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(h,d,n)
);
ALTER TABLE public.shiri_metrics_counts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.shiri_metrics_counts FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.shiri_metric_upsert(p_h text,p_events jsonb,p_v text) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE allowed text[] := ARRAY['first_save','subsequent_save','report_view','friend_view','sync_error','app_open','auth_set'];
        e jsonb; added integer := 0;
BEGIN
 IF p_h IS NULL OR p_h !~ '^[0-9a-f]{32}$' THEN RETURN 0; END IF;
 IF p_events IS NULL OR jsonb_typeof(p_events)<>'array' OR jsonb_array_length(p_events)<1 OR jsonb_array_length(p_events)>30 THEN RETURN 0; END IF;
 FOR e IN SELECT * FROM jsonb_array_elements(p_events) LOOP
   IF (e->>'name') = ANY(allowed) AND e->>'day' ~ '^\d{4}-\d{2}-\d{2}$' AND e->>'count' ~ '^[1-9][0-9]{0,4}$' THEN
     INSERT INTO public.shiri_metrics_counts(h,d,n,c,v)
       VALUES(p_h,(e->>'day')::date,e->>'name',(e->>'count')::int,coalesce(left(p_v,20),''))
       ON CONFLICT (h,d,n) DO UPDATE SET c=shiri_metrics_counts.c+EXCLUDED.c,v=EXCLUDED.v,t=now();
     added:=added+1;
   END IF;
 END LOOP;
 RETURN added;
END $$;
REVOKE ALL ON FUNCTION public.shiri_metric_upsert(text,jsonb,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.shiri_metric_upsert(text,jsonb,text) TO service_role;

-- Owner-facing weekly aggregation. Read from the SQL editor; there is deliberately
-- no client-facing statistics endpoint and the app never queries this view.
CREATE OR REPLACE VIEW public.shiri_metrics_weekly AS
WITH days AS (
  SELECT ((now() AT TIME ZONE 'Asia/Shanghai')::date - (i-1)) AS d FROM generate_series(1,7) AS i
),
open_days AS (
  SELECT h, count(*)::int AS days FROM public.shiri_metrics_counts
  WHERE n='app_open' AND d IN (SELECT d FROM days) GROUP BY h
)
SELECT
  (SELECT count(*) FROM open_days) AS wau,
  (SELECT count(*) FROM open_days WHERE days>=3) AS wau3,
  CASE WHEN (SELECT count(*) FROM open_days)>0
       THEN round(100.0*(SELECT count(*) FROM open_days WHERE days>=3)/(SELECT count(*) FROM open_days),1) END AS h1_rate,
  (SELECT count(DISTINCT h) FROM public.shiri_metrics_counts WHERE n IN ('first_save','subsequent_save') AND d IN (SELECT d FROM days)) AS savers,
  (SELECT count(DISTINCT h) FROM public.shiri_metrics_counts WHERE n='report_view' AND d IN (SELECT d FROM days)) AS reporters,
  (SELECT count(DISTINCT h) FROM public.shiri_metrics_counts WHERE n='friend_view' AND d IN (SELECT d FROM days)) AS friend_viewers,
  (SELECT count(DISTINCT h) FROM public.shiri_metrics_counts WHERE n='auth_set' AND d IN (SELECT d FROM days)) AS auth_setters,
  (SELECT count(DISTINCT h) FROM public.shiri_metrics_counts WHERE n='sync_error' AND d IN (SELECT d FROM days)) AS sync_error_users;

NOTIFY pgrst, 'reload schema';
