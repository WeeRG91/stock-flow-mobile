import { describe, expect, test } from 'vitest';

import { parseProblemDetails } from '@/infrastructure/http/parseProblemDetails';

describe('parseProblemDetails', () => {
  test('retains validated field metadata without arbitrary server content', () => {
    expect(
      parseProblemDetails({
        status: 200,
        title: 'Untrusted title',
        detail: '<html>Untrusted detail</html>',
        traceId: 'synthetic-trace',
        errors: { Quantity: ['Quantity must be positive.'], 'Lines[0].Quantity': ['Required.'] },
      }),
    ).toEqual({
      traceId: 'synthetic-trace',
      validationErrors: { Quantity: ['Quantity must be positive.'], 'Lines[0].Quantity': ['Required.'] },
    });
  });

  test.each([null, undefined, [], 'error', 500, true])('ignores a non-object body: %s', (body) => {
    expect(parseProblemDetails(body)).toEqual({});
  });

  test.each([null, 123, '', '   ', 'x'.repeat(201)])('ignores an invalid trace ID', (traceId) => {
    expect(parseProblemDetails({ traceId })).toEqual({});
  });

  test('accepts trace ID at the configured length boundary', () => {
    expect(parseProblemDetails({ traceId: 'x'.repeat(200) }).traceId).toHaveLength(200);
  });

  test.each([null, [], 'invalid', 123])('ignores an invalid field-error dictionary', (errors) => {
    expect(parseProblemDetails({ errors })).toEqual({});
  });

  test('drops malformed fields while preserving valid fields', () => {
    const errors = {
      Valid: ['Required.'],
      Mixed: ['Required.', 123],
      Empty: [],
      Blank: ['  '],
      TooLong: ['x'.repeat(501)],
      TooMany: Array.from({ length: 11 }, () => 'Required.'),
      '': ['Required.'],
      ['x'.repeat(201)]: ['Required.'],
    };
    expect(parseProblemDetails({ errors })).toEqual({ validationErrors: { Valid: ['Required.'] } });
  });

  test('accepts message and field limits at their boundaries', () => {
    const key = 'x'.repeat(200);
    const messages = Array.from({ length: 10 }, () => 'x'.repeat(500));
    expect(parseProblemDetails({ errors: { [key]: messages } })).toEqual({
      validationErrors: { [key]: messages },
    });
  });

  test('retains no more than fifty fields', () => {
    const errors = Object.fromEntries(Array.from({ length: 51 }, (_, index) => [`Field${index}`, ['Required.']]));
    const metadata = parseProblemDetails({ errors });
    expect(Object.keys(metadata.validationErrors ?? {})).toHaveLength(50);
    expect(metadata.validationErrors).not.toHaveProperty('Field50');
  });

  test('treats a prototype-named field as data without changing object prototypes', () => {
    const body: unknown = JSON.parse('{"errors":{"__proto__":["Required."]}}');
    const errors = parseProblemDetails(body).validationErrors;
    expect(errors).toBeDefined();
    expect(Object.hasOwn(errors!, '__proto__')).toBe(true);
    expect(Object.getPrototypeOf(errors)).toBe(Object.prototype);
    expect(Object.getPrototypeOf({})).toBe(Object.prototype);
  });
});
