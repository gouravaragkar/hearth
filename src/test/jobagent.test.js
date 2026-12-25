import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import handler from '../../api/jobagent';

const visit = async (method, userAgent) => {
  const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end: vi.fn() };
  await handler({ method, headers: { 'user-agent': userAgent } }, res);
  return res;
};
const sent = () => JSON.parse(fetch.mock.calls[0][1].body);
const CHROME = 'Mozilla/5.0 (Macintosh) Chrome/140.0 Safari/537.36';

describe('/jobagent short link', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true })));
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('counts a person and forwards with an uncached temporary redirect', async () => {
    const res = await visit('GET', CHROME);
    expect(sent()).toEqual({ p_link: 'jobagent', p_is_bot: false });
    expect(res.statusCode).toBe(302);
    expect(res.headers.Location).toBe('https://claude.ai/artifact/FRN74dYtDJTdbX48BfZ9pj');
    expect(res.headers['Cache-Control']).toBe('no-store');
    expect(res.end).toHaveBeenCalled();
  });

  it('marks link preview bots separately', async () => {
    await visit('GET', 'LinkedInBot/1.0 (compatible; Mozilla/5.0)');
    expect(sent().p_is_bot).toBe(true);
  });

  it('does not count HEAD requests', async () => {
    const res = await visit('HEAD', CHROME);
    expect(fetch).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(302);
  });

  it('still forwards when counting fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetch.mockRejectedValue(new Error('down'));
    expect((await visit('GET', CHROME)).statusCode).toBe(302);
  });
});
