import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export async function verifyStorage(client) {
  const { rows: [bucket] } = await client.query("SELECT public, file_size_limit, allowed_mime_types FROM storage.buckets WHERE id='futurelearn'");
  assert(bucket?.public, 'futurelearn must be a public bucket');
  assert.equal(Number(bucket.file_size_limit), 5242880);
  assert.deepEqual([...bucket.allowed_mime_types].sort(), ['image/gif', 'image/jpeg', 'image/png', 'image/webp']);
  assert((await client.query("SELECT relrowsecurity FROM pg_class WHERE oid='storage.objects'::regclass")).rows[0].relrowsecurity);

  // Metadata fixtures test RLS only; no binary objects are written. Always rolled back.
  await client.query('SAVEPOINT storage_verification');
  try {
    // Storage's delete guard normally requires the API. This transaction-local
    // setting permits deleting rollback-only metadata fixtures, never real files.
    await client.query("SELECT set_config('storage.allow_delete_query','true',true)");
    const owner = randomUUID(), stranger = randomUUID();
    const image = `${owner}/${randomUUID()}.png`;
    const otherBucket = `storage-check-${randomUUID()}`;
    await client.query('INSERT INTO storage.buckets(id,name) VALUES ($1,$1)', [otherBucket]);
    async function role(name, uid = null) {
      assert(['postgres', 'authenticated', 'anon'].includes(name));
      await client.query(`SET LOCAL ROLE ${name}`);
      await client.query("SELECT set_config('request.jwt.claim.sub',$1,true)", [uid || '']);
    }
    async function rejects(sql, params) {
      await client.query('SAVEPOINT storage_expected_failure');
      let error;
      try { await client.query(sql, params); } catch (caught) { error = caught; }
      await client.query('ROLLBACK TO SAVEPOINT storage_expected_failure');
      await client.query('RELEASE SAVEPOINT storage_expected_failure');
      assert.equal(error?.code, '42501', 'Storage RLS must deny this write');
    }
    const insert = 'INSERT INTO storage.objects(bucket_id,name,owner_id) VALUES ($1,$2,$3)';
    await role('authenticated', owner);
    await client.query(insert, ['futurelearn', image, owner]);
    assert.equal((await client.query('SELECT id FROM storage.objects WHERE bucket_id=$1 AND name=$2', ['futurelearn', image])).rowCount, 1);
    await rejects(insert, ['futurelearn', `${stranger}/forged.png`, owner]);
    await rejects(insert, ['futurelearn', `${owner}/forged.png`, stranger]);
    await rejects(insert, ['futurelearn', `${owner}/script.svg`, owner]);
    await rejects(insert, [otherBucket, `${owner}/other.png`, owner]);
    assert.equal((await client.query("UPDATE storage.objects SET name=$1 WHERE bucket_id='futurelearn' AND name=$2", [`${owner}/renamed.png`, image])).rowCount, 0);

    await role('authenticated', stranger);
    assert.equal((await client.query("SELECT id FROM storage.objects WHERE bucket_id='futurelearn' AND name=$1", [image])).rowCount, 0);
    assert.equal((await client.query("DELETE FROM storage.objects WHERE bucket_id='futurelearn' AND name=$1", [image])).rowCount, 0);
    await role('anon');
    await rejects(insert, ['futurelearn', `${owner}/anonymous.png`, owner]);
    assert.equal((await client.query("DELETE FROM storage.objects WHERE bucket_id='futurelearn' AND name=$1", [image])).rowCount, 0);
    await role('authenticated', owner);
    assert.equal((await client.query("DELETE FROM storage.objects WHERE bucket_id='futurelearn' AND name=$1", [image])).rowCount, 1);
    console.log('Verified Storage: public image bucket, 5 MB/MIME restrictions, own-folder upload/list/delete, stranger/anonymous/other-bucket/owner-spoof/SVG denial, immutable paths. Metadata fixtures rolled back; binary upload not tested.');
  } finally {
    await client.query('ROLLBACK TO SAVEPOINT storage_verification');
    await client.query('RELEASE SAVEPOINT storage_verification');
  }
}
