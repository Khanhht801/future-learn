-- FutureLearn: 14 core tables + consultation requests and learning goals.
-- Intentionally excludes learning_sessions. No demo progress is imported.
-- Run as the database migration owner, not from the browser.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
SELECT pg_advisory_xact_lock(20261120, 150000);

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '' CHECK (char_length(full_name) <= 150),
  avatar_path text CHECK (char_length(avatar_path) <= 1024),
  timezone text NOT NULL DEFAULT 'Asia/Bangkok',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.learners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 1 AND 150),
  grade smallint CHECK (grade BETWEEN 1 AND 12),
  avatar_path text CHECK (char_length(avatar_path) <= 1024),
  timezone text NOT NULL DEFAULT 'Asia/Bangkok',
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX learners_created_by_idx ON public.learners(created_by);

CREATE TABLE public.learner_memberships (
  learner_id uuid NOT NULL REFERENCES public.learners(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner', 'guardian', 'learner')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (learner_id, profile_id)
);
CREATE INDEX learner_memberships_profile_idx ON public.learner_memberships(profile_id, learner_id);
CREATE UNIQUE INDEX learner_memberships_one_owner_idx ON public.learner_memberships(learner_id) WHERE role = 'owner';

CREATE TABLE public.subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  position integer NOT NULL DEFAULT 0 CHECK (position >= 0),
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  description text NOT NULL DEFAULT '',
  image_path text,
  position integer NOT NULL DEFAULT 0 CHECK (position >= 0),
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (subject_id, slug)
);

CREATE TABLE public.lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id uuid NOT NULL REFERENCES public.units(id) ON DELETE RESTRICT,
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  description text NOT NULL DEFAULT '',
  position integer NOT NULL DEFAULT 0 CHECK (position >= 0),
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (unit_id, slug)
);

CREATE TABLE public.activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE RESTRICT,
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  kind text NOT NULL CHECK (kind IN ('vocabulary', 'practice', 'quiz', 'mission')),
  content_version integer NOT NULL DEFAULT 1 CHECK (content_version > 0),
  -- Presentation settings only. Never store private answer keys here.
  settings jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(settings) = 'object'),
  position integer NOT NULL DEFAULT 0 CHECK (position >= 0),
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (lesson_id, slug, content_version),
  UNIQUE (id, content_version)
);

CREATE TABLE public.vocabulary_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id uuid NOT NULL REFERENCES public.lessons(id) ON DELETE RESTRICT,
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  word text NOT NULL CHECK (char_length(btrim(word)) BETWEEN 1 AND 200),
  meaning text NOT NULL CHECK (char_length(btrim(meaning)) BETWEEN 1 AND 500),
  phonetic text,
  image_path text,
  audio_path text,
  position integer NOT NULL DEFAULT 0 CHECK (position >= 0),
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (lesson_id, slug)
);

CREATE TABLE public.activity_progress (
  learner_id uuid NOT NULL REFERENCES public.learners(id) ON DELETE CASCADE,
  activity_id uuid NOT NULL REFERENCES public.activities(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'in_progress' CHECK (status IN ('not_started', 'in_progress', 'completed')),
  -- Resume position is not a score or proof for granting rewards.
  resume_state jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(resume_state) = 'object' AND octet_length(resume_state::text) <= 16384),
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (learner_id, activity_id),
  CHECK ((status = 'completed') = (completed_at IS NOT NULL)),
  CHECK (completed_at IS NULL OR completed_at >= started_at)
);
CREATE INDEX activity_progress_activity_idx ON public.activity_progress(activity_id);
CREATE INDEX activity_progress_resume_idx ON public.activity_progress(learner_id, updated_at DESC);

CREATE TABLE public.exercise_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id uuid NOT NULL REFERENCES public.learners(id) ON DELETE CASCADE,
  activity_id uuid NOT NULL,
  activity_version integer NOT NULL CHECK (activity_version > 0),
  -- Retry the same request with the same key, not a second attempt.
  request_id uuid NOT NULL,
  score integer NOT NULL CHECK (score >= 0),
  total_questions integer NOT NULL CHECK (total_questions > 0),
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (activity_id, activity_version) REFERENCES public.activities(id, content_version) ON DELETE RESTRICT,
  UNIQUE (learner_id, request_id),
  CHECK (score <= total_questions),
  CHECK (completed_at >= started_at)
);
CREATE INDEX exercise_attempts_history_idx ON public.exercise_attempts(learner_id, completed_at DESC);
CREATE INDEX exercise_attempts_activity_idx ON public.exercise_attempts(activity_id, activity_version);

CREATE TABLE public.vocabulary_progress (
  learner_id uuid NOT NULL REFERENCES public.learners(id) ON DELETE CASCADE,
  vocabulary_item_id uuid NOT NULL REFERENCES public.vocabulary_items(id) ON DELETE RESTRICT,
  learned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (learner_id, vocabulary_item_id)
);
CREATE INDEX vocabulary_progress_item_idx ON public.vocabulary_progress(vocabulary_item_id);

CREATE TABLE public.reward_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id uuid NOT NULL REFERENCES public.learners(id) ON DELETE CASCADE,
  amount integer NOT NULL CHECK (amount <> 0),
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 1 AND 500),
  source_key text NOT NULL CHECK (char_length(btrim(source_key)) BETWEEN 1 AND 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (learner_id, source_key)
);
CREATE INDEX reward_events_history_idx ON public.reward_events(learner_id, created_at DESC);

CREATE TABLE public.badge_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  description text NOT NULL DEFAULT '',
  image_path text,
  -- Rule identifiers/configuration are evaluated by trusted server code.
  criteria jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(criteria) = 'object'),
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.learner_badges (
  learner_id uuid NOT NULL REFERENCES public.learners(id) ON DELETE CASCADE,
  badge_id uuid NOT NULL REFERENCES public.badge_definitions(id) ON DELETE RESTRICT,
  earned_at timestamptz NOT NULL DEFAULT now(),
  claimed_at timestamptz,
  PRIMARY KEY (learner_id, badge_id),
  CHECK (claimed_at IS NULL OR claimed_at >= earned_at)
);
CREATE INDEX learner_badges_badge_idx ON public.learner_badges(badge_id);

CREATE TABLE public.consultation_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 1 AND 150),
  phone_number text NOT NULL CHECK (phone_number ~ '^[0-9]{10}$'),
  consultation_class text NOT NULL CHECK (char_length(btrim(consultation_class)) BETWEEN 1 AND 100),
  channel text NOT NULL CHECK (channel IN ('ambassador', 'advertising', 'school', 'other')),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'resolved', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX consultation_requests_profile_idx ON public.consultation_requests(profile_id);
CREATE INDEX consultation_requests_queue_idx ON public.consultation_requests(status, created_at);

CREATE TABLE public.learning_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id uuid NOT NULL REFERENCES public.learners(id) ON DELETE CASCADE,
  metric text NOT NULL CHECK (metric IN ('activities_completed', 'words_learned', 'exercises_completed')),
  cadence text NOT NULL CHECK (cadence IN ('daily', 'weekly')),
  target integer NOT NULL CHECK (target BETWEEN 1 AND 10000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (learner_id, metric, cadence)
);

-- Membership roles come from trusted writes, never user-editable metadata.
CREATE FUNCTION private.can_access_learner(target uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.learner_memberships
    WHERE learner_id = target AND profile_id = (SELECT auth.uid()));
$$;
CREATE FUNCTION private.can_write_learning(target uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.learner_memberships
    WHERE learner_id = target AND profile_id = (SELECT auth.uid()) AND role IN ('owner', 'learner'));
$$;
CREATE FUNCTION private.can_manage_learner(target uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.learner_memberships
    WHERE learner_id = target AND profile_id = (SELECT auth.uid()) AND role IN ('owner', 'guardian'));
$$;
REVOKE ALL ON FUNCTION private.can_access_learner(uuid), private.can_write_learning(uuid), private.can_manage_learner(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.can_access_learner(uuid), private.can_write_learning(uuid), private.can_manage_learner(uuid) TO authenticated, service_role;

CREATE FUNCTION private.touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
CREATE FUNCTION private.validate_timezone()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = NEW.timezone) THEN
    RAISE EXCEPTION 'Invalid timezone' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.touch_updated_at(), private.validate_timezone() FROM PUBLIC, anon, authenticated;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['profiles','learners','subjects','units','lessons','activities','vocabulary_items','activity_progress','badge_definitions','consultation_requests','learning_goals'] LOOP
    EXECUTE format('CREATE TRIGGER touch_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION private.touch_updated_at()', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['profiles','learners'] LOOP
    EXECUTE format('CREATE TRIGGER validate_timezone BEFORE INSERT OR UPDATE OF timezone ON public.%I FOR EACH ROW EXECUTE FUNCTION private.validate_timezone()', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['profiles','learners','learner_memberships','subjects','units','lessons','activities','vocabulary_items','activity_progress','exercise_attempts','vocabulary_progress','reward_events','badge_definitions','learner_badges','consultation_requests','learning_goals'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END;
$$;

GRANT SELECT ON public.profiles, public.learners, public.learner_memberships,
  public.activity_progress, public.exercise_attempts, public.vocabulary_progress,
  public.reward_events, public.learner_badges, public.consultation_requests, public.learning_goals TO authenticated;
GRANT UPDATE (full_name, avatar_path, timezone) ON public.profiles TO authenticated;
GRANT UPDATE (display_name, grade, avatar_path, timezone) ON public.learners TO authenticated;
GRANT INSERT ON public.activity_progress, public.vocabulary_progress, public.learning_goals TO authenticated;
GRANT UPDATE (status, resume_state, completed_at) ON public.activity_progress TO authenticated;
GRANT UPDATE (target) ON public.learning_goals TO authenticated;
GRANT DELETE ON public.learning_goals TO authenticated;
GRANT SELECT ON public.subjects, public.units, public.lessons, public.activities, public.vocabulary_items, public.badge_definitions TO anon, authenticated;

CREATE POLICY profiles_read_self ON public.profiles FOR SELECT TO authenticated USING (id = (SELECT auth.uid()));
CREATE POLICY profiles_update_self ON public.profiles FOR UPDATE TO authenticated USING (id = (SELECT auth.uid())) WITH CHECK (id = (SELECT auth.uid()));
CREATE POLICY learners_read_members ON public.learners FOR SELECT TO authenticated USING (private.can_access_learner(id));
CREATE POLICY learners_update_managers ON public.learners FOR UPDATE TO authenticated USING (private.can_manage_learner(id)) WITH CHECK (private.can_manage_learner(id));
CREATE POLICY memberships_read_self ON public.learner_memberships FOR SELECT TO authenticated USING (profile_id = (SELECT auth.uid()));

-- Parent publication is checked at every level; drafts stay private.
CREATE POLICY subjects_read_published ON public.subjects FOR SELECT TO anon, authenticated USING (is_published);
CREATE POLICY units_read_published ON public.units FOR SELECT TO anon, authenticated USING (is_published AND EXISTS (SELECT 1 FROM public.subjects WHERE id = subject_id));
CREATE POLICY lessons_read_published ON public.lessons FOR SELECT TO anon, authenticated USING (is_published AND EXISTS (SELECT 1 FROM public.units WHERE id = unit_id));
CREATE POLICY activities_read_published ON public.activities FOR SELECT TO anon, authenticated USING (is_published AND EXISTS (SELECT 1 FROM public.lessons WHERE id = lesson_id));
CREATE POLICY vocabulary_read_published ON public.vocabulary_items FOR SELECT TO anon, authenticated USING (is_published AND EXISTS (SELECT 1 FROM public.lessons WHERE id = lesson_id));
CREATE POLICY badges_read_published ON public.badge_definitions FOR SELECT TO anon, authenticated USING (is_published);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['activity_progress','exercise_attempts','vocabulary_progress','reward_events','learner_badges','learning_goals'] LOOP
    EXECUTE format('CREATE POLICY read_learner_data ON public.%I FOR SELECT TO authenticated USING (private.can_access_learner(learner_id))', t);
  END LOOP;
END;
$$;
CREATE POLICY progress_insert_self ON public.activity_progress FOR INSERT TO authenticated
  WITH CHECK (private.can_write_learning(learner_id) AND EXISTS (SELECT 1 FROM public.activities WHERE id = activity_id));
CREATE POLICY progress_update_self ON public.activity_progress FOR UPDATE TO authenticated
  USING (private.can_write_learning(learner_id))
  WITH CHECK (private.can_write_learning(learner_id) AND EXISTS (SELECT 1 FROM public.activities WHERE id = activity_id));
CREATE POLICY vocabulary_insert_self ON public.vocabulary_progress FOR INSERT TO authenticated
  WITH CHECK (private.can_write_learning(learner_id) AND EXISTS (SELECT 1 FROM public.vocabulary_items WHERE id = vocabulary_item_id));
CREATE POLICY goals_insert_managers ON public.learning_goals FOR INSERT TO authenticated WITH CHECK (private.can_manage_learner(learner_id));
CREATE POLICY goals_update_managers ON public.learning_goals FOR UPDATE TO authenticated USING (private.can_manage_learner(learner_id)) WITH CHECK (private.can_manage_learner(learner_id));
CREATE POLICY goals_delete_managers ON public.learning_goals FOR DELETE TO authenticated USING (private.can_manage_learner(learner_id));
CREATE POLICY consultation_read_self ON public.consultation_requests FOR SELECT TO authenticated USING (profile_id = (SELECT auth.uid()));

-- Provision profiles only. Never trust metadata for membership/authorization.
CREATE FUNCTION private.handle_new_auth_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.profiles(id, full_name)
  VALUES (NEW.id, left(coalesce(NEW.raw_user_meta_data->>'full_name', ''), 150))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.handle_new_auth_user() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER futurelearn_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION private.handle_new_auth_user();
INSERT INTO public.profiles(id, full_name)
SELECT id, left(coalesce(raw_user_meta_data->>'full_name', ''), 150) FROM auth.users
ON CONFLICT (id) DO NOTHING;

-- Atomic learner + owner creation. Membership invitations remain server-only.
CREATE FUNCTION public.create_learner(display_name text, grade smallint DEFAULT NULL, timezone text DEFAULT 'Asia/Bangkok')
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE caller uuid := (SELECT auth.uid()); new_learner uuid;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501'; END IF;
  INSERT INTO public.learners(display_name, grade, timezone, created_by)
  VALUES (btrim(display_name), grade, timezone, caller) RETURNING id INTO new_learner;
  INSERT INTO public.learner_memberships(learner_id, profile_id, role) VALUES (new_learner, caller, 'owner');
  RETURN new_learner;
END;
$$;
REVOKE ALL ON FUNCTION public.create_learner(text, smallint, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_learner(text, smallint, text) TO authenticated, service_role;

COMMENT ON TABLE public.activity_progress IS 'Self-reported learning position/status; not authoritative evidence for rewards or graded results.';
COMMENT ON TABLE public.exercise_attempts IS 'Append-only graded results written by trusted server code after validating a submission.';
COMMENT ON TABLE public.reward_events IS 'Server-only reward ledger. source_key prevents duplicate awards on request retries.';
COMMENT ON TABLE public.consultation_requests IS 'Write through a validated, rate-limited server endpoint; no anonymous direct inserts.';
COMMENT ON TABLE public.vocabulary_progress IS 'One learned word per learner; aggregate counts instead of storing duplicate totals.';
NOTIFY pgrst, 'reload schema';
COMMIT;
