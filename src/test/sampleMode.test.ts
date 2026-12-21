import { describe, expect, it, vi } from 'vitest';
import { detectMode } from '../lib/sampleMode';
import type { Client } from '../lib/api';

const noSleep = { sleep: async () => undefined, forceSample: false };
const health = (...answers: (Response | Error)[]) => {
  const fn = vi.fn(async () => {
    const a = answers.shift() ?? new Error('no more');
    if (a instanceof Error) throw a;
    return a;
  });
  return fn as unknown as typeof fetch & typeof fn;
};

describe('detectMode', () => {
  it('첫 시도가 실패해도 재시도에서 성공하면 live', async () => {
    const f = health(new Error('reset'), Response.json({ ok: true, hasKey: true }));
    expect(await detectMode(f, noSleep)).toBe('live');
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('3번 모두 실패하면 sample이 아니라 unavailable, 대기는 400·800ms', async () => {
    const sleep = vi.fn(async () => undefined);
    const f = health(new Response('x', { status: 503 }), new Error('x'), new Response('<!doctype html>', { status: 200 }));
    expect(await detectMode(f, { ...noSleep, sleep })).toBe('unavailable');
    expect(f).toHaveBeenCalledTimes(3);
    expect(sleep.mock.calls.map((c) => (c as unknown as number[])[0])).toEqual([400, 800]);
  });

  it('hasKey:false도 unavailable(다시 묻지 않음)', async () => {
    const f = health(Response.json({ ok: true, hasKey: false }));
    expect(await detectMode(f, noSleep)).toBe('unavailable');
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('?sample=1일 때만 sample이고 health를 부르지 않는다', async () => {
    const f = health();
    expect(await detectMode(f, { ...noSleep, search: '?sample=1' })).toBe('sample');
    expect(await detectMode(f, { ...noSleep, search: '?view=gap&sample=1' })).toBe('sample');
    expect(f).not.toHaveBeenCalled();
  });
});

describe('warmCategories', () => {
  it('업종별 핵심 4개 경로를 순차로 부르고, 저장본(STALE)이나 오류가 오면 멈춘다', async () => {
    const { warmCategories } = await import('../lib/warm');
    const ctrl = new AbortController();
    const seen: string[] = [];
    const ok = { mode: "live", get: vi.fn(async (p: string) => (seen.push(p), { data: {} })) } as unknown as Client;
    expect(await warmCategories(ok, ['a', 'b'], ctrl.signal, 0)).toBe(8);
    expect(seen.slice(0, 4)).toEqual(['categories/a/rankings', 'categories/a/matrix', 'categories/a/citations', 'categories/a/graph']);
    const stale = { mode: "live", get: vi.fn(async () => ({ data: {}, staleBecause: new Error("x") })) } as unknown as Client;
    expect(await warmCategories(stale, ['a', 'b'], ctrl.signal, 0)).toBe(1);
    const failing = { mode: "live", get: vi.fn().mockRejectedValue(new Error("429")) } as unknown as Client;
    expect(await warmCategories(failing, ['a'], ctrl.signal, 0)).toBe(1);
  });
});
