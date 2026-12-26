// This file manages your app's settings, nightly rates and booking price calculations.
import { supabase } from "./supabase";

// fallback/default room prices. Used when DB has no rates yet or rates is missing
const DEFAULT_RATES = {
  'one-bed': 0,
  'two-bed': 0,
  'big-studio': 0,
  'small-studio': 0,
};

// This function loads app settings from Supabase.
// A failed query throws, so callers can tell a load failure apart from successfully loaded rates
// (it must never be mistaken for "rates are all zero").
export const getSettings = async () => {
  const { data, error } = await supabase
  .from('settings')
  .select('*')

  if (error) throw new Error(error.message || 'Failed to load settings.');

  // Transform array into object
  const map = {};
  (data || []).forEach(row => { map[row.key] = row.value });

  return {
    rates: map.rates || DEFAULT_RATES,
  };

};

// This function saves pricing settings to the database
export const saveRates = async (rates) => {
  const { error } = await supabase
    .from('settings')
    .upsert({ key: 'rates', value: rates })  // upsert means UPDATE if exists and INSERT if not. So, if rates row exists -> update it, otherwise -> create it

  if (error) return { success: false, error: error.message };
  return { success: true };
};

// This function serves as your booking price calculator
export const getSuggestedAmount = (typeKey, nights, rates = {} ) => {
  const r = { ...DEFAULT_RATES, ...rates };

  const rateMap = {
    'one-bed': r ['one-bed'],
    'two-bed': r['two-bed'],
    'big-studio-only': r['big-studio'],
    'small-studio-only': r['small-studio'],
    'both-studios': r['big-studio'] + r['small-studio'],
    'three-bed-big': r['two-bed'] + r['big-studio'],
    'three-bed-small': r['two-bed'] + r['small-studio'],
    'four-bed': r['two-bed'] + r['big-studio'] + r['small-studio'],
  };

  const rate = rateMap[typeKey] || 0;  // get suggested nightly price for chosen booking
  return rate > 0 ? rate * nights : 0;
};