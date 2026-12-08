import { describe, expect, test } from 'vitest';

import type { HttpMethod } from '@/infrastructure/http/HttpRequestOptions';
import { createApiConfig } from '@/infrastructure/http/apiConfig';
import { prepareRequest } from '@/infrastructure/http/prepareRequest';

const config = createApiConfig('https://localhost:7167');

describe('prepareRequest', () => {
  test('defaults to a JSON-accepting GET without credentials, redirects or a body', () => {
    const { url, init } = prepareRequest(config, '/api/auth/me');
    const headers = new Headers(init.headers);
    expect(url.href).toBe('https://localhost:7167/api/auth/me');
    expect(init.method).toBe('GET');
    expect(headers.get('Accept')).toBe('application/json');
    expect(headers.has('Content-Type')).toBe(false);
    expect(headers.has('Authorization')).toBe(false);
    expect(init.body).toBeUndefined();
    expect(init.credentials).toBe('omit');
    expect(init.redirect).toBe('error');
  });

  test.each(['POST', 'PUT', 'PATCH', 'DELETE'] as const)('serializes a JSON body for %s', (method) => {
    const { init } = prepareRequest(config, '/api/synthetic', { method, json: { quantity: 5 } });
    expect(init.method).toBe(method);
    expect(init.body).toBe('{"quantity":5}');
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json');
  });

  test.each(['GET', 'HEAD'] as const)('rejects a JSON body for %s', (method) => {
    expect(() => prepareRequest(config, '/api/synthetic', { method, json: null })).toThrow(
      'GET and HEAD requests cannot contain a JSON body.',
    );
  });

  test('preserves caller headers and signal without mutating caller Headers', () => {
    const headers = new Headers({ Accept: 'application/problem+json', 'X-Synthetic': 'test' });
    const controller = new AbortController();
    const { init } = prepareRequest(config, '/api/synthetic', {
      method: 'POST',
      json: null,
      headers,
      signal: controller.signal,
    });
    expect(new Headers(init.headers).get('Accept')).toBe('application/problem+json');
    expect(new Headers(init.headers).get('X-Synthetic')).toBe('test');
    expect(init.body).toBe('null');
    expect(init.signal).toBe(controller.signal);
    expect(headers.has('Content-Type')).toBe(false);
  });

  test('enforces JSON content type when serializing JSON', () => {
    const { init } = prepareRequest(config, '/api/synthetic', {
      method: 'POST',
      json: { value: false },
      headers: { 'Content-Type': 'text/plain' },
    });
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json');
  });

  test('rejects a value whose JSON serialization produces no body', () => {
    expect(() => prepareRequest(config, '/api/synthetic', { method: 'POST', json: () => undefined })).toThrow(
      'The request body cannot be serialized as JSON.',
    );
  });

  test('rejects circular JSON without sending a request', () => {
    const value: { self?: unknown } = {};
    value.self = value;
    expect(() => prepareRequest(config, '/api/synthetic', { method: 'POST', json: value })).toThrow(TypeError);
  });

  test('delegates optional query encoding and destination checks', () => {
    const { url } = prepareRequest(config, '/api/inventory', { query: { pageNumber: 2, warehouseId: undefined } });
    expect(url.search).toBe('?pageNumber=2');
    expect(() => prepareRequest(config, 'https://other.example.invalid/api/inventory')).toThrow();
  });

  test('keeps credential and redirect policy even for untyped extra options', () => {
    const options = { method: 'GET' as HttpMethod, credentials: 'include', redirect: 'follow' };
    const { init } = prepareRequest(config, '/api/auth/me', options);
    expect(init.credentials).toBe('omit');
    expect(init.redirect).toBe('error');
  });
});
