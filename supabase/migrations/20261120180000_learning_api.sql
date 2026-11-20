BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

UPDATE public.activities a SET settings=a.settings || '{"left":8,"right":5,"options":[11,12,13,14]}'::jsonb
FROM public.lessons l JOIN public.units u ON u.id=l.unit_id JOIN public.subjects s ON s.id=u.subject_id
WHERE a.lesson_id=l.id AND s.slug='math' AND u.slug='addition' AND l.slug='addition' AND a.slug='practice' AND a.content_version=1;

CREATE FUNCTION public.ensure_default_learner()
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE caller uuid := (SELECT auth.uid()); result uuid; display text;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(caller::text, 0));
  SELECT learner_id INTO result FROM public.learner_memberships WHERE profile_id=caller ORDER BY created_at, learner_id LIMIT 1;
  IF result IS NOT NULL THEN RETURN result; END IF;
  SELECT nullif(btrim(full_name),'') INTO display FROM public.profiles WHERE id=caller;
  RETURN public.create_learner(coalesce(display,'Học viên'), NULL::smallint, 'Asia/Bangkok');
END;
$$;

CREATE FUNCTION public.save_vocabulary_learning(p_learner uuid, p_activity uuid, p_learned text[], p_current text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE lesson uuid; total integer; learned integer; first_started timestamptz;
BEGIN
  IF NOT private.can_write_learning(p_learner) THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
  SELECT a.lesson_id INTO lesson FROM public.activities a JOIN public.lessons l ON l.id=a.lesson_id
    JOIN public.units u ON u.id=l.unit_id JOIN public.subjects s ON s.id=u.subject_id
    WHERE a.id=p_activity AND a.kind='vocabulary' AND a.is_published AND l.is_published AND u.is_published AND s.is_published;
  IF lesson IS NULL THEN RAISE EXCEPTION 'Invalid activity' USING ERRCODE='22023'; END IF;
  IF cardinality(p_learned) > 1000 OR p_learned IS NULL OR NOT EXISTS (SELECT 1 FROM public.vocabulary_items WHERE lesson_id=lesson AND slug=p_current AND is_published)
    OR EXISTS (SELECT 1 FROM unnest(p_learned) AS requested(word_slug) WHERE NOT EXISTS (SELECT 1 FROM public.vocabulary_items v WHERE v.lesson_id=lesson AND v.slug=requested.word_slug AND v.is_published)) THEN
    RAISE EXCEPTION 'Invalid words' USING ERRCODE='22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_learner::text || p_activity::text,0));
  INSERT INTO public.vocabulary_progress(learner_id,vocabulary_item_id)
    SELECT p_learner,id FROM public.vocabulary_items WHERE lesson_id=lesson AND is_published AND slug=ANY(p_learned)
    ON CONFLICT DO NOTHING;
  SELECT count(*) INTO total FROM public.vocabulary_items WHERE lesson_id=lesson AND is_published;
  SELECT count(*) INTO learned FROM public.vocabulary_progress p JOIN public.vocabulary_items v ON v.id=p.vocabulary_item_id
    WHERE p.learner_id=p_learner AND v.lesson_id=lesson AND v.is_published;
  INSERT INTO public.activity_progress(learner_id,activity_id,status,resume_state,completed_at)
    VALUES(p_learner,p_activity,CASE WHEN total>0 AND learned=total THEN 'completed' ELSE 'in_progress' END,
      jsonb_build_object('current',p_current),CASE WHEN total>0 AND learned=total THEN now() ELSE NULL END)
    ON CONFLICT(learner_id,activity_id) DO UPDATE SET resume_state=excluded.resume_state,
      status=excluded.status,completed_at=coalesce(public.activity_progress.completed_at,excluded.completed_at);
  IF total>0 AND learned=total THEN
    INSERT INTO public.reward_events(learner_id,amount,reason,source_key)
      VALUES(p_learner,20,'Hoàn thành học từ vựng','vocabulary:' || p_activity::text) ON CONFLICT DO NOTHING;
  END IF;
END;
$$;

CREATE FUNCTION public.submit_vocabulary_attempt(p_learner uuid, p_activity uuid, p_answers jsonb, p_request uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE lesson uuid; version integer; total integer; score integer; previous integer;
BEGIN
  IF NOT private.can_write_learning(p_learner) THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
  SELECT a.lesson_id,a.content_version INTO lesson,version FROM public.activities a JOIN public.lessons l ON l.id=a.lesson_id
    JOIN public.units u ON u.id=l.unit_id JOIN public.subjects s ON s.id=u.subject_id
    WHERE a.id=p_activity AND a.kind IN ('practice','quiz') AND a.settings ? 'legacy_topic_id'
      AND a.is_published AND l.is_published AND u.is_published AND s.is_published;
  IF lesson IS NULL OR p_request IS NULL OR jsonb_typeof(p_answers) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Invalid submission' USING ERRCODE='22023'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_learner::text || p_request::text,0));
  SELECT e.score INTO previous FROM public.exercise_attempts e WHERE e.learner_id=p_learner AND e.request_id=p_request;
  IF FOUND THEN
    IF NOT EXISTS (SELECT 1 FROM public.exercise_attempts WHERE learner_id=p_learner AND request_id=p_request AND activity_id=p_activity) THEN RAISE EXCEPTION 'Request already used' USING ERRCODE='22023'; END IF;
    RETURN previous;
  END IF;
  SELECT count(*) INTO total FROM public.vocabulary_items WHERE lesson_id=lesson AND is_published;
  IF total=0 OR jsonb_array_length(p_answers)<>total
    OR (SELECT count(DISTINCT item->>'word') FROM jsonb_array_elements(p_answers) item)<>total
    OR EXISTS (SELECT 1 FROM jsonb_array_elements(p_answers) item WHERE
      NOT EXISTS (SELECT 1 FROM public.vocabulary_items WHERE lesson_id=lesson AND is_published AND slug=item->>'word') OR
      NOT EXISTS (SELECT 1 FROM public.vocabulary_items WHERE lesson_id=lesson AND is_published AND slug=item->>'choice'))
    OR (SELECT count(*) FROM public.vocabulary_progress p JOIN public.vocabulary_items v ON v.id=p.vocabulary_item_id WHERE p.learner_id=p_learner AND v.lesson_id=lesson AND v.is_published)<>total THEN
    RAISE EXCEPTION 'Incomplete or invalid answers' USING ERRCODE='22023';
  END IF;
  SELECT count(*) INTO score FROM jsonb_array_elements(p_answers) item WHERE item->>'word'=item->>'choice';
  INSERT INTO public.exercise_attempts(learner_id,activity_id,activity_version,request_id,score,total_questions)
    VALUES(p_learner,p_activity,version,p_request,score,total);
  INSERT INTO public.activity_progress(learner_id,activity_id,status,completed_at)
    VALUES(p_learner,p_activity,'completed',now()) ON CONFLICT(learner_id,activity_id)
    DO UPDATE SET status='completed',completed_at=coalesce(public.activity_progress.completed_at,excluded.completed_at);
  RETURN score;
END;
$$;

CREATE FUNCTION public.claim_learning_badge(p_learner uuid, p_badge uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE metric text; target integer; value integer:=0; zone text; today date; cursor_day date;
BEGIN
  IF NOT private.can_write_learning(p_learner) THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
  SELECT b.criteria->>'metric',(b.criteria->>'target')::integer INTO metric,target FROM public.badge_definitions b WHERE id=p_badge AND is_published;
  IF target IS NULL OR target<=0 THEN RAISE EXCEPTION 'Invalid badge' USING ERRCODE='22023'; END IF;
  IF metric='words_learned' THEN SELECT count(*) INTO value FROM public.vocabulary_progress WHERE learner_id=p_learner;
  ELSIF metric='math_exercises_completed' THEN
    SELECT count(*) INTO value FROM public.exercise_attempts e JOIN public.activities a ON a.id=e.activity_id
      JOIN public.lessons l ON l.id=a.lesson_id JOIN public.units u ON u.id=l.unit_id JOIN public.subjects s ON s.id=u.subject_id WHERE e.learner_id=p_learner AND s.slug='math';
  ELSIF metric IN ('lessons_completed','units_completed','math_units_completed') THEN
    WITH completed_lessons AS (
      SELECT l.id,l.unit_id FROM public.lessons l WHERE l.is_published
      AND EXISTS (SELECT 1 FROM public.activities WHERE lesson_id=l.id AND is_published)
      AND NOT EXISTS (SELECT 1 FROM public.activities a WHERE a.lesson_id=l.id AND a.is_published AND NOT (
        (a.kind='vocabulary' AND NOT EXISTS (SELECT 1 FROM public.vocabulary_items v WHERE v.lesson_id=l.id AND v.is_published AND NOT EXISTS
          (SELECT 1 FROM public.vocabulary_progress p WHERE p.learner_id=p_learner AND p.vocabulary_item_id=v.id)))
        OR EXISTS (SELECT 1 FROM public.exercise_attempts e WHERE e.learner_id=p_learner AND e.activity_id=a.id)))
    ), completed_units AS (
      SELECT u.id,s.slug subject FROM public.units u JOIN public.subjects s ON s.id=u.subject_id WHERE u.is_published AND s.is_published
      AND EXISTS (SELECT 1 FROM completed_lessons WHERE unit_id=u.id)
      AND NOT EXISTS (SELECT 1 FROM public.lessons l WHERE l.unit_id=u.id AND l.is_published AND NOT EXISTS (SELECT 1 FROM completed_lessons c WHERE c.id=l.id))
    ) SELECT CASE WHEN metric='lessons_completed' THEN (SELECT count(*) FROM completed_lessons)
      WHEN metric='math_units_completed' THEN (SELECT count(*) FROM completed_units WHERE subject='math') ELSE (SELECT count(*) FROM completed_units) END INTO value;
  ELSIF metric='consecutive_study_days' THEN
    SELECT timezone INTO zone FROM public.learners WHERE id=p_learner;
    today:=(now() AT TIME ZONE zone)::date; cursor_day:=today;
    LOOP
      IF EXISTS (SELECT 1 FROM public.vocabulary_progress WHERE learner_id=p_learner AND (learned_at AT TIME ZONE zone)::date=cursor_day)
        OR EXISTS (SELECT 1 FROM public.activity_progress WHERE learner_id=p_learner AND (completed_at AT TIME ZONE zone)::date=cursor_day)
        OR EXISTS (SELECT 1 FROM public.exercise_attempts WHERE learner_id=p_learner AND (completed_at AT TIME ZONE zone)::date=cursor_day) THEN value:=value+1;
      ELSIF cursor_day<>today THEN EXIT; END IF;
      cursor_day:=cursor_day-1;
    END LOOP;
  END IF;
  IF value<target THEN RAISE EXCEPTION 'Badge not eligible' USING ERRCODE='22023'; END IF;
  INSERT INTO public.learner_badges(learner_id,badge_id,claimed_at) VALUES(p_learner,p_badge,now())
    ON CONFLICT(learner_id,badge_id) DO UPDATE SET claimed_at=coalesce(public.learner_badges.claimed_at,excluded.claimed_at);
END;
$$;
CREATE FUNCTION public.save_mission_progress(p_learner uuid, p_scores integer[])
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE activity record; i integer:=1; score integer;
BEGIN
  IF NOT private.can_write_learning(p_learner) THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
  IF p_scores IS NULL OR cardinality(p_scores)<>6 OR array_ndims(p_scores)<>1 OR array_lower(p_scores,1)<>1 THEN RAISE EXCEPTION 'Invalid scores' USING ERRCODE='22023'; END IF;
  FOR i IN 1..6 LOOP
    IF p_scores[i] IS NULL OR p_scores[i]<0 OR p_scores[i]>10 OR (i>1 AND p_scores[i]>0 AND p_scores[i-1]<10) THEN RAISE EXCEPTION 'Invalid sequence' USING ERRCODE='22023'; END IF;
  END LOOP;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_learner::text || ':mercury',0)); i:=1;
  FOR activity IN SELECT a.id FROM public.activities a JOIN public.lessons l ON l.id=a.lesson_id JOIN public.units u ON u.id=l.unit_id JOIN public.subjects s ON s.id=u.subject_id
    WHERE a.kind='mission' AND a.settings->>'route'='dashboard/math/mercury/' AND a.is_published AND l.is_published AND u.is_published AND s.is_published
    ORDER BY a.position,a.slug LOOP
    IF i>6 THEN RAISE EXCEPTION 'Unsupported mission catalog' USING ERRCODE='22023'; END IF;
    SELECT greatest(p_scores[i],CASE WHEN (resume_state->>'completed_questions') ~ '^(10|[0-9])$' THEN (resume_state->>'completed_questions')::integer ELSE 0 END) INTO score FROM public.activity_progress WHERE learner_id=p_learner AND activity_id=activity.id;
    score:=coalesce(score,p_scores[i]);
    IF score>0 THEN
      INSERT INTO public.activity_progress(learner_id,activity_id,status,resume_state,completed_at)
        VALUES(p_learner,activity.id,CASE WHEN score=10 THEN 'completed' ELSE 'in_progress' END,jsonb_build_object('completed_questions',score),CASE WHEN score=10 THEN now() ELSE NULL END)
        ON CONFLICT(learner_id,activity_id) DO UPDATE SET status=excluded.status,resume_state=excluded.resume_state,completed_at=coalesce(public.activity_progress.completed_at,excluded.completed_at);
    END IF;
    i:=i+1;
  END LOOP;
  IF i<>7 THEN RAISE EXCEPTION 'Incomplete mission catalog' USING ERRCODE='22023'; END IF;
END;
$$;
CREATE FUNCTION public.submit_addition_attempt(p_learner uuid, p_activity uuid, p_answer integer, p_request uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE config jsonb; version integer; score integer;
BEGIN
  IF NOT private.can_write_learning(p_learner) THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
  SELECT a.settings,a.content_version INTO config,version FROM public.activities a JOIN public.lessons l ON l.id=a.lesson_id
    JOIN public.units u ON u.id=l.unit_id JOIN public.subjects s ON s.id=u.subject_id
    WHERE a.id=p_activity AND s.slug='math' AND u.slug='addition' AND l.slug='addition'
    AND a.is_published AND l.is_published AND u.is_published AND s.is_published;
  IF config IS NULL OR p_request IS NULL OR p_answer IS NULL OR NOT coalesce(config->'options' @> to_jsonb(ARRAY[p_answer]),false) THEN RAISE EXCEPTION 'Invalid answer' USING ERRCODE='22023'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_learner::text || p_request::text,0));
  SELECT e.score INTO score FROM public.exercise_attempts e WHERE e.learner_id=p_learner AND e.request_id=p_request;
  IF FOUND THEN
    IF NOT EXISTS (SELECT 1 FROM public.exercise_attempts WHERE learner_id=p_learner AND request_id=p_request AND activity_id=p_activity) THEN RAISE EXCEPTION 'Request already used' USING ERRCODE='22023'; END IF;
    RETURN score;
  END IF;
  score:=CASE WHEN p_answer=(config->>'left')::integer+(config->>'right')::integer THEN 1 ELSE 0 END;
  INSERT INTO public.exercise_attempts(learner_id,activity_id,activity_version,request_id,score,total_questions)
    VALUES(p_learner,p_activity,version,p_request,score,1) ON CONFLICT(learner_id,request_id) DO NOTHING;
  IF NOT EXISTS (SELECT 1 FROM public.exercise_attempts WHERE learner_id=p_learner AND activity_id=p_activity AND request_id=p_request) THEN RAISE EXCEPTION 'Request already used' USING ERRCODE='22023'; END IF;
  IF score=1 THEN
    INSERT INTO public.activity_progress(learner_id,activity_id,status,completed_at) VALUES(p_learner,p_activity,'completed',now())
      ON CONFLICT(learner_id,activity_id) DO UPDATE SET status='completed',completed_at=coalesce(public.activity_progress.completed_at,excluded.completed_at);
  END IF;
  SELECT e.score INTO score FROM public.exercise_attempts e WHERE e.learner_id=p_learner AND e.request_id=p_request;
  RETURN score;
END;
$$;
REVOKE ALL ON FUNCTION public.ensure_default_learner(), public.save_vocabulary_learning(uuid,uuid,text[],text), public.submit_vocabulary_attempt(uuid,uuid,jsonb,uuid), public.claim_learning_badge(uuid,uuid), public.save_mission_progress(uuid,integer[]), public.submit_addition_attempt(uuid,uuid,integer,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_default_learner(), public.save_vocabulary_learning(uuid,uuid,text[],text), public.submit_vocabulary_attempt(uuid,uuid,jsonb,uuid), public.claim_learning_badge(uuid,uuid), public.save_mission_progress(uuid,integer[]), public.submit_addition_attempt(uuid,uuid,integer,uuid) TO authenticated;
-- All learning writes now use validated, atomic RPCs. Read policies stay unchanged.
REVOKE INSERT, UPDATE ON public.vocabulary_progress, public.activity_progress FROM authenticated;
REVOKE UPDATE (status,resume_state,completed_at) ON public.activity_progress FROM authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
