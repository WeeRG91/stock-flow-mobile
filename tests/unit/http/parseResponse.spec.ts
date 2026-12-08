import { describe, expect, test, vi } from 'vitest';

import { ApiError } from '@/infrastructure/http/ApiError';
import { parseResponse } from '@/infrastructure/http/parseResponse';

describe('parseResponse', () => {
  test.each(['application/json', 'Application/JSON; charset=utf-8', 'application/problem+json'])(
    'parses successful JSON with content type %s',
    async (contentType) => {
      const response = new Response('{"items":[]}', { headers: { 'Content-Type': contentType } });
      const read = vi.spyOn(response, 'text');
      await expect(parseResponse(response, 'GET')).resolves.toEqual({ items: [] });
      expect(read).toHaveBeenCalledTimes(1);
    },
  );

  test.each(['null', '[]', '0', 'false', '"value"'])(
    'returns valid JSON %s without claiming DTO validation',
    async (body) => {
      await expect(
        parseResponse(new Response(body, { headers: { 'Content-Type': 'application/json' } }), 'GET'),
      ).resolves.toEqual(JSON.parse(body));
    },
  );

  test('returns undefined for 204 without reading a body', async () => {
    const response = new Response(null, { status: 204 });
    const read = vi.spyOn(response, 'text');
    await expect(parseResponse(response, 'DELETE')).resolves.toBeUndefined();
    expect(read).not.toHaveBeenCalled();
  });

  test('returns undefined for successful HEAD without reading a body', async () => {
    const response = new Response(null);
    const read = vi.spyOn(response, 'text');
    await expect(parseResponse(response, 'HEAD')).resolves.toBeUndefined();
    expect(read).not.toHaveBeenCalled();
  });

  test.each([400, 401, 403, 404, 409, 429, 500])(
    'retains actual HTTP %i with validated problem metadata',
    async (status) => {
      const response = new Response(
        JSON.stringify({
          status: 200,
          traceId: 'synthetic-trace',
          errors: { Quantity: ['Required.'] },
          detail: 'Untrusted detail',
        }),
        { status, headers: { 'Content-Type': 'application/problem+json' } },
      );
      await expect(parseResponse(response, 'GET')).rejects.toMatchObject({
        name: 'ApiError',
        failure: { kind: 'http', status, traceId: 'synthetic-trace', validationErrors: { Quantity: ['Required.'] } },
      });
    },
  );

  test.each(['<html>Internal diagnostic</html>', '', '{broken'])(
    'preserves HTTP failure with an unusable body',
    async (body) => {
      const error = await parseResponse(new Response(body, { status: 500 }), 'GET').catch((value: unknown) => value);
      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({ failure: { kind: 'http', status: 500 } });
      expect((error as ApiError).message).not.toContain('Internal diagnostic');
    },
  );

  test.each([
    ['application/json', ''],
    ['application/json', '   '],
    ['application/json', '{broken'],
    ['text/html', '<html>Unexpected</html>'],
    ['text/plain', '{}'],
    ['', '{}'],
  ])('rejects invalid successful content (%s)', async (contentType, body) => {
    await expect(
      parseResponse(new Response(body, { headers: { 'Content-Type': contentType } }), 'GET'),
    ).rejects.toMatchObject({ failure: { kind: 'invalid-response' } });
  });

  test('does not treat failed HEAD as an empty success', async () => {
    await expect(parseResponse(new Response(null, { status: 401 }), 'HEAD')).rejects.toMatchObject({
      failure: { kind: 'http', status: 401 },
    });
  });

  test('leaves response stream failures for the executor to classify', async () => {
    const response = new Response(null);
    const streamFailure = new TypeError('Synthetic interrupted stream');
    vi.spyOn(response, 'text').mockRejectedValue(streamFailure);
    await expect(parseResponse(response, 'GET')).rejects.toBe(streamFailure);
  });
});
