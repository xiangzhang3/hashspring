-- Run only after deploying the backward-compatible author routes.
-- Retain the returned list for rollback. Never rewrite syndicated credits or revision history.
BEGIN;
CREATE TEMP TABLE byline_map(old_name text primary key, new_name text, expected int) ON COMMIT DROP;
INSERT INTO byline_map VALUES
 ('hashspring特约作者Atlas','Ethan Tan',3),
 ('hashspring特约作者Nova','Chloe Chan',2),
 ('hashspring特约作者Ryan','Narin Chai',2),
 ('hashspring特约作者Iris','Layla Noor',2),
 ('hashspring特约作者Leo','Min-jun Kim',2);
LOCK TABLE public.articles IN SHARE ROW EXCLUSIVE MODE NOWAIT;
DO $$
BEGIN
 IF EXISTS (SELECT FROM byline_map m WHERE
   (SELECT count(*) FROM public.articles a WHERE a.author=m.old_name AND a.is_published) <> m.expected)
 THEN RAISE EXCEPTION 'Byline counts changed. Review before proceeding.';
 END IF;
END $$;
UPDATE public.articles a SET author=m.new_name
FROM byline_map m WHERE a.author=m.old_name AND a.is_published
RETURNING a.slug,m.old_name,a.author;
COMMIT;
