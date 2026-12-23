// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { createConsultationsRepository } from './consultations.repository.mjs';
import { validateConsultationPayload } from './consultations.validator.mjs';

const sample = {
  full_name: 'TEST - Ho so gia lap', phone_number: '0000000000',
  consultation_class: 'TEST - Lop 3', channel: 'other',
};

describe('consultation input constraints', () => {
  it.each([
    { full_name: '   ' }, { full_name: 'a'.repeat(151) },
    { phone_number: 0 }, { phone_number: '000' },
    { consultation_class: 'a'.repeat(101) }, { consultation_class: ' ' },
    { channel: 'unsupported' },
  ])('rejects invalid fields: %j', fields => {
    expect(validateConsultationPayload({ ...sample, ...fields }).valid).toBe(false);
  });

  it('accepts database character limits including Unicode characters', () => {
    expect(validateConsultationPayload({
      ...sample, full_name: '🌟'.repeat(150), consultation_class: 'a'.repeat(100),
    }).valid).toBe(true);
  });
});

describe('consultations repository', () => {
  it('lists only the latest 50 requests in a deterministic order', async () => {
    const rows = [{ id: 'test-request' }];
    const database = { query: vi.fn().mockResolvedValue({ rows }) };
    expect(await createConsultationsRepository(database).list()).toEqual(rows);
    const [sql] = database.query.mock.calls[0];
    expect(sql).toContain('ORDER BY created_at DESC, id DESC');
    expect(sql).toContain('LIMIT 50');
    expect(sql).not.toContain('SELECT *');
  });

  it('passes values separately from SQL and always leaves profile ownership unset', async () => {
    const created = { id: 'test-id', status: 'new', created_at: '2026-12-23T00:00:00Z' };
    const database = { query: vi.fn().mockResolvedValue({ rows: [created] }) };
    const repository = createConsultationsRepository(database);
    const name = "TEST O'Brien'; SELECT 1; --";
    expect(await repository.create({ ...sample, full_name: name })).toEqual(created);
    const [sql, values] = database.query.mock.calls[0];
    expect(sql).toContain('INSERT INTO public.consultation_requests');
    expect(sql).toContain('VALUES ($1, $2, $3, $4, $5)');
    expect(sql).not.toContain(name);
    expect(values).toEqual([null, name, sample.phone_number, sample.consultation_class, sample.channel]);
  });

  it('fails if the database returns no created record', async () => {
    const repository = createConsultationsRepository({ query: vi.fn().mockResolvedValue({ rows: [] }) });
    await expect(repository.create(sample)).rejects.toThrow('no record');
  });
});
