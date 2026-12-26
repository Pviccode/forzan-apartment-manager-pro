// H6 regression tests: settings loading must report failures instead of returning zero rates
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { supabase } from './supabase';
import { getSettings, saveRates } from './settingsService';

// The Supabase client is replaced with a fake: these tests never touch a network or database
vi.mock('./supabase', () => ({ supabase: { from: vi.fn() } }));

const SAVED = { 'one-bed': 15000, 'two-bed': 30000, 'big-studio': 20000, 'small-studio': 12000 };

const fakeQuery = ({ select, upsert }) => {
  supabase.from.mockReturnValue({
    select: vi.fn(async () => select),
    upsert: vi.fn(async () => upsert),
  });
};

beforeEach(() => {
  supabase.from.mockReset();
});

describe('getSettings', () => {
  it('throws when the query fails, instead of returning zero rates', async () => {
    fakeQuery({ select: { data: null, error: { message: 'permission denied for table settings' } } });
    await expect(getSettings()).rejects.toThrow('permission denied for table settings');
  });

  it('returns the saved rates when the query succeeds', async () => {
    fakeQuery({ select: { data: [{ key: 'rates', value: SAVED }], error: null } });
    await expect(getSettings()).resolves.toEqual({ rates: SAVED });
  });

  it('still returns zero defaults when the query succeeds but no rates row exists yet', async () => {
    fakeQuery({ select: { data: [], error: null } });
    await expect(getSettings()).resolves.toEqual({
      rates: { 'one-bed': 0, 'two-bed': 0, 'big-studio': 0, 'small-studio': 0 },
    });
  });
});

describe('saveRates', () => {
  it('upserts exactly the given rates under the "rates" key', async () => {
    fakeQuery({ upsert: { error: null } });
    await expect(saveRates(SAVED)).resolves.toEqual({ success: true });
    const query = supabase.from.mock.results[0].value;
    expect(supabase.from).toHaveBeenCalledWith('settings');
    expect(query.upsert).toHaveBeenCalledWith({ key: 'rates', value: SAVED });
  });

  it('reports a failed save', async () => {
    fakeQuery({ upsert: { error: { message: 'network error' } } });
    await expect(saveRates(SAVED)).resolves.toEqual({ success: false, error: 'network error' });
  });
});
