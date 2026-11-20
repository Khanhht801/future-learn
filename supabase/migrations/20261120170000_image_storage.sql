BEGIN;

-- Public website images only. Storage API enforces these bucket restrictions.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'futurelearn' AND public) THEN
    RAISE EXCEPTION 'Create the public futurelearn bucket before applying image storage policies';
  END IF;
END;
$$;

UPDATE storage.buckets
SET file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
WHERE id = 'futurelearn';

-- Unique, immutable paths: <authenticated user UUID>/<image UUID>.<extension>.
CREATE POLICY futurelearn_images_insert ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'futurelearn'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND owner_id = (SELECT auth.uid())::text
  AND lower(storage.extension(name)) IN ('jpg', 'jpeg', 'png', 'webp', 'gif')
);

-- SELECT is for listing/removing one's own uploads. Public URLs remain readable
-- by everyone through Storage's public endpoint without a SELECT policy.
CREATE POLICY futurelearn_images_select ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'futurelearn'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND owner_id = (SELECT auth.uid())::text
);

CREATE POLICY futurelearn_images_delete ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'futurelearn'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND owner_id = (SELECT auth.uid())::text
);

-- No UPDATE/upsert permission: replacing an image creates a new path and URL.
COMMIT;
