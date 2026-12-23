-- =============================================================================
-- Samiul Methods — Supabase SQL Pack
-- Includes:
--   1. Global Weekly Leaderboard (public-safe Top 15, no email/phone/UUID)
--   2. Manual Enroll / Unenroll (without TrxID)
--   3. 1-Click Broadcast Message (All / Enrolled Only / Free Only)
--
-- How to run:
--   Open Supabase Dashboard -> SQL Editor -> New Query
--   Paste this entire file -> Click "Run"
-- Safe to run multiple times (idempotent).
-- =============================================================================

-- 1) Manual Enrollments Table (safe alongside existing FRPB enrollment)
CREATE TABLE IF NOT EXISTS public.manual_enrollments (
  user_id uuid PRIMARY KEY,
  enrolled boolean NOT NULL DEFAULT true,
  note text DEFAULT 'manual',
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.manual_enrollments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own manual enrollment" ON public.manual_enrollments;
CREATE POLICY "Users can read own manual enrollment"
  ON public.manual_enrollments
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

REVOKE ALL ON public.manual_enrollments FROM anon, authenticated;
GRANT SELECT ON public.manual_enrollments TO authenticated;

-- 2) Student check: does the logged-in user have a manual enrollment grant?
CREATE OR REPLACE FUNCTION public.sm_my_manual_enroll()
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'enrolled',
    coalesce(
      (SELECT m.enrolled FROM public.manual_enrollments m WHERE m.user_id = auth.uid()),
      false
    )
  );
$$;

REVOKE ALL ON FUNCTION public.sm_my_manual_enroll() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sm_my_manual_enroll() TO authenticated;

-- 3) Admin: list manually enrolled user IDs (verified via existing admin_panel)
CREATE OR REPLACE FUNCTION public.admin_manual_enroll_list(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_items jsonb;
BEGIN
  IF coalesce((public.admin_panel(p_code, 'list', '', '')->>'ok')::boolean, false) IS NOT TRUE THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Unauthorized');
  END IF;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'user_id', m.user_id::text,
        'enrolled', m.enrolled,
        'note', coalesce(m.note, ''),
        'updated_at', m.updated_at
      )
      ORDER BY m.updated_at DESC
    ),
    '[]'::jsonb
  )
  INTO v_items
  FROM public.manual_enrollments m
  WHERE m.enrolled = true;

  RETURN jsonb_build_object('ok', true, 'items', v_items);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_manual_enroll_list(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_manual_enroll_list(text) TO anon, authenticated;

-- 4) Admin: manually Enroll or Unenroll any student without TrxID
CREATE OR REPLACE FUNCTION public.admin_manual_enroll(
  p_code text,
  p_user_id text,
  p_enroll boolean DEFAULT true,
  p_note text DEFAULT 'manual'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid;
BEGIN
  IF coalesce((public.admin_panel(p_code, 'list', '', '')->>'ok')::boolean, false) IS NOT TRUE THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Unauthorized');
  END IF;

  BEGIN
    v_uid := trim(p_user_id)::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Invalid user_id');
  END;

  INSERT INTO public.manual_enrollments (user_id, enrolled, note, updated_at)
  VALUES (v_uid, coalesce(p_enroll, true), left(coalesce(nullif(trim(p_note), ''), 'manual'), 120), now())
  ON CONFLICT (user_id) DO UPDATE
    SET enrolled = EXCLUDED.enrolled,
        note = EXCLUDED.note,
        updated_at = now();

  RETURN jsonb_build_object(
    'ok', true,
    'user_id', v_uid::text,
    'enrolled', coalesce(p_enroll, true)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_manual_enroll(text, text, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_manual_enroll(text, text, boolean, text) TO anon, authenticated;

-- 5) Public-safe Global Leaderboard (Top 15 — NO emails, phones, or UUIDs exposed)
CREATE OR REPLACE FUNCTION public.sm_leaderboard()
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  WITH stats AS (
    SELECT
      coalesce(nullif(left(trim(p.data->'sm-prof'->>'nm'), 40), ''), 'Student') AS display_name,
      coalesce(
        (
          SELECT count(*)::int
          FROM jsonb_each_text(
            CASE
              WHEN jsonb_typeof(p.data->'sm-vp2') = 'object' THEN p.data->'sm-vp2'
              ELSE '{}'::jsonb
            END
          ) kv
          WHERE kv.value = '1'
        ),
        0
      ) AS completed,
      CASE
        WHEN jsonb_typeof(p.data->'sm-exams') = 'array' THEN jsonb_array_length(p.data->'sm-exams')
        ELSE 0
      END AS exam_count,
      coalesce(
        (
          SELECT round(avg(
            CASE
              WHEN (ex->>'pct') ~ '^[0-9]+(\.[0-9]+)?$' THEN (ex->>'pct')::numeric
              ELSE 0
            END
          ))::int
          FROM jsonb_array_elements(
            CASE
              WHEN jsonb_typeof(p.data->'sm-exams') = 'array' THEN p.data->'sm-exams'
              ELSE '[]'::jsonb
            END
          ) ex
        ),
        0
      ) AS avg_exam
    FROM public.progress p
  ),
  ranked AS (
    SELECT
      display_name,
      completed,
      exam_count,
      avg_exam,
      (completed * 10 + round(avg_exam / 5.0)::int) AS score
    FROM stats
    WHERE completed > 0 OR exam_count > 0
    ORDER BY score DESC, completed DESC, avg_exam DESC
    LIMIT 15
  )
  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'rank', rn,
        'name', display_name,
        'completed', completed,
        'exam_count', exam_count,
        'avg_exam', avg_exam,
        'score', score
      )
      ORDER BY rn ASC
    ),
    '[]'::jsonb
  )
  FROM (
    SELECT row_number() OVER (ORDER BY score DESC, completed DESC, avg_exam DESC) AS rn, *
    FROM ranked
  ) t;
$$;

REVOKE ALL ON FUNCTION public.sm_leaderboard() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sm_leaderboard() TO anon, authenticated;

-- 6) Admin: 1-Click Broadcast Announcement into students' inbox (public.messages)
CREATE OR REPLACE FUNCTION public.admin_broadcast_message(
  p_code text,
  p_body text,
  p_target text DEFAULT 'all'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_body text := left(trim(coalesce(p_body, '')), 1000);
  v_target text := lower(trim(coalesce(p_target, 'all')));
  v_frpb jsonb;
  v_student jsonb;
  v_uid uuid;
  v_is_enrolled boolean;
  v_is_blocked boolean;
  v_count int := 0;
BEGIN
  IF coalesce((public.admin_panel(p_code, 'list', '', '')->>'ok')::boolean, false) IS NOT TRUE THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Unauthorized');
  END IF;

  IF length(v_body) < 2 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Message too short');
  END IF;

  IF v_target NOT IN ('all', 'enrolled', 'free') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Invalid target');
  END IF;

  v_frpb := public.frpb_admin(p_code, 'list', '');
  IF coalesce((v_frpb->>'ok')::boolean, false) IS NOT TRUE THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Unable to read student list');
  END IF;

  FOR v_student IN
    SELECT value FROM jsonb_array_elements(coalesce(v_frpb->'students', '[]'::jsonb))
  LOOP
    v_is_blocked := coalesce((v_student->>'blocked')::boolean, false);
    IF v_is_blocked THEN
      CONTINUE;
    END IF;

    BEGIN
      v_uid := (v_student->>'id')::uuid;
    EXCEPTION WHEN invalid_text_representation THEN
      CONTINUE;
    END;

    v_is_enrolled := coalesce((v_student->>'enrolled')::boolean, false)
      OR coalesce(
        (SELECT m.enrolled FROM public.manual_enrollments m WHERE m.user_id = v_uid),
        false
      );

    IF v_target = 'enrolled' AND NOT v_is_enrolled THEN
      CONTINUE;
    END IF;

    IF v_target = 'free' AND v_is_enrolled THEN
      CONTINUE;
    END IF;

    INSERT INTO public.messages (user_id, body)
    VALUES (v_uid, '📢 ' || v_body);

    v_count := v_count + 1;
  END LOOP;

  RETURN jsonb_build_object('ok', true, 'count', v_count, 'target', v_target);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_broadcast_message(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_broadcast_message(text, text, text) TO anon, authenticated;
