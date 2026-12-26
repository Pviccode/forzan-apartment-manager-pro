// H6 regression tests: validation of the Settings nightly rates before saving
import { describe, it, expect } from 'vitest';
import { RATE_FIELDS, ratesToFormValues, validateRates } from './rateValidation';

const VALID = { 'one-bed': 15000, 'two-bed': 30000, 'big-studio': 20000, 'small-studio': 12000 };

describe('validateRates', () => {
  it('accepts four whole-naira amounts above zero and returns them exactly', () => {
    const result = validateRates(VALID);
    expect(result.valid).toBe(true);
    expect(result.rates).toEqual(VALID);
    expect(result.fieldErrors).toEqual({});
  });

  it('returns only the four rate keys, never extra values', () => {
    const result = validateRates({ ...VALID, 'four-bed': 99, extra: 'x' });
    expect(result.valid).toBe(true);
    expect(Object.keys(result.rates).sort()).toEqual(RATE_FIELDS.map(f => f.key).sort());
  });

  it.each([
    ['an empty string', ''],
    ['null', null],
    ['undefined', undefined],
    ['whitespace', '   '],
  ])('rejects an empty field (%s) instead of turning it into zero', (_label, value) => {
    const result = validateRates({ ...VALID, 'big-studio': value });
    expect(result.valid).toBe(false);
    expect(result.rates).toBeNull();
    expect(result.fieldErrors['big-studio']).toBe('Enter a nightly rate.');
    expect(result.message).toBe('Rates not saved. Please enter a rate for Big Studio.');
  });

  it('rejects an all-empty form and flags all four fields', () => {
    const result = validateRates(ratesToFormValues({}));
    expect(result.valid).toBe(false);
    expect(Object.keys(result.fieldErrors)).toHaveLength(4);
  });

  it.each([
    ['zero', 0],
    ['a negative number', -5000],
    ['the string "0"', '0'],
    ['a negative string', '-5000'],
  ])('rejects %s', (_label, value) => {
    const result = validateRates({ ...VALID, 'one-bed': value });
    expect(result.valid).toBe(false);
    expect(result.fieldErrors['one-bed']).toBe('Enter a whole-naira amount greater than ₦0.');
    expect(result.message).toBe('Rates not saved. Please use a whole-naira amount greater than ₦0 for 1 Bed (Partial Unit).');
  });

  it.each([
    ['a fraction', 1500.5],
    ['NaN', NaN],
    ['Infinity', Infinity],
    ['an amount beyond the safe integer range', 2 ** 53],
    ['an exponent string', '1e5'],
    ['a comma-formatted string', '12,000'],
    ['a decimal string', '12000.50'],
    ['text', 'abc'],
    ['a boolean', true],
    ['an object', {}],
  ])('rejects invalid or non-whole-naira input: %s', (_label, value) => {
    const result = validateRates({ ...VALID, 'small-studio': value });
    expect(result.valid).toBe(false);
    expect(result.rates).toBeNull();
    expect(result.fieldErrors['small-studio']).toBe('Enter a whole-naira amount greater than ₦0.');
  });

  it('accepts a digit-only string (as a stored value may be) as whole naira', () => {
    const result = validateRates({ ...VALID, 'two-bed': ' 30000 ' });
    expect(result.valid).toBe(true);
    expect(result.rates['two-bed']).toBe(30000);
  });

  it('names both missing and invalid fields in one message', () => {
    const result = validateRates({ ...VALID, 'one-bed': '', 'two-bed': 0 });
    expect(result.message).toBe(
      'Rates not saved. Please enter a rate for 1 Bed (Partial Unit) and use a whole-naira amount greater than ₦0 for 2 Bed (Full Unit).'
    );
  });
});

describe('ratesToFormValues', () => {
  it('maps saved rates to the four fields and shows missing or zero rates as empty', () => {
    expect(ratesToFormValues({ 'one-bed': 1, 'two-bed': 0 })).toEqual({ 'one-bed': 1, 'two-bed': '', 'big-studio': '', 'small-studio': '' });
    expect(ratesToFormValues(undefined)).toEqual({ 'one-bed': '', 'two-bed': '', 'big-studio': '', 'small-studio': '' });
  });
});
