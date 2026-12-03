import { describe, expect, it, vi, afterEach } from 'vitest';
import { getApiBaseUrl, apiUrl } from './apiUrl';
import { api } from '../services/api';

describe('apiUrl & safe JSON response handling', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    if (typeof window !== 'undefined') {
      localStorage.removeItem('mb_custom_server_url');
    }
  });

  it('clears stale masti-base.lovable.app custom server URL so requests stay same-origin', () => {
    localStorage.setItem('mb_custom_server_url', 'https://masti-base.lovable.app');
    expect(getApiBaseUrl()).toBe('');
    expect(localStorage.getItem('mb_custom_server_url')).toBeNull();
    expect(apiUrl('/api/v1/media?limit=100')).toBe('/api/v1/media?limit=100');
  });

  it('returns safe structured error instead of throwing SyntaxError when /api/v1/media returns HTML', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('<!doctype html><html><body>Project not found</body></html>', {
          status: 404,
          headers: { 'content-type': 'text/html; charset=UTF-8' },
        })
      )
    );

    const res = await api.getMedia({ limit: 100, sort: 'newest' });
    expect(res.success).toBe(false);
    expect(String(res.error || '')).toContain('Server error (404)');
  });
});
