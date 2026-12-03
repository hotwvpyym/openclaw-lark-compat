/**
 * Regression tests for extractFooterSessionMetrics model-source selection
 * (defect report 2026-12-03: streaming card footer showed the *selected*
 * model instead of the *active* fallback model during rate-limit fallback).
 */

import { describe, expect, it } from 'vitest';
import { extractFooterSessionMetrics } from '../src/card/streaming-card-controller';

describe('extractFooterSessionMetrics — model source selection', () => {
  it('prefers fallbackNotice.activeModel while fallback is active', () => {
    const metrics = extractFooterSessionMetrics({
      model: 'kimi-for-coding',
      fallbackNotice: {
        kind: 'active',
        selectedModel: 'kimi/kimi-for-coding',
        activeModel: 'deepseek/deepseek-flash',
        reason: 'rate limit',
      },
      inputTokens: 100,
      outputTokens: 50,
    });
    expect(metrics?.model).toBe('deepseek/deepseek-flash');
    expect(metrics?.inputTokens).toBe(100);
    expect(metrics?.outputTokens).toBe(50);
  });

  it('falls back to entry.model when fallbackNotice.kind is not "active"', () => {
    const metrics = extractFooterSessionMetrics({
      model: 'kimi-for-coding',
      fallbackNotice: { kind: 'resolved' },
    });
    expect(metrics?.model).toBe('kimi-for-coding');
  });

  it('falls back to entry.model when activeModel is missing or blank', () => {
    expect(
      extractFooterSessionMetrics({
        model: 'kimi-for-coding',
        fallbackNotice: { kind: 'active' },
      })?.model,
    ).toBe('kimi-for-coding');
    expect(
      extractFooterSessionMetrics({
        model: 'kimi-for-coding',
        fallbackNotice: { kind: 'active', activeModel: '   ' },
      })?.model,
    ).toBe('kimi-for-coding');
  });

  it('trims the active model name', () => {
    const metrics = extractFooterSessionMetrics({
      model: 'kimi-for-coding',
      fallbackNotice: { kind: 'active', activeModel: ' deepseek/deepseek-flash ' },
    });
    expect(metrics?.model).toBe('deepseek/deepseek-flash');
  });

  it('behaves identically to legacy cores without fallbackNotice', () => {
    const metrics = extractFooterSessionMetrics({
      model: 'kimi-for-coding',
      inputTokens: 10,
    });
    expect(metrics?.model).toBe('kimi-for-coding');
    expect(extractFooterSessionMetrics({ inputTokens: 10 })?.model).toBeUndefined();
    expect(extractFooterSessionMetrics({ model: 42 })?.model).toBeUndefined();
  });

  it('ignores malformed fallbackNotice values', () => {
    expect(extractFooterSessionMetrics({ model: 'kimi-for-coding', fallbackNotice: 'oops' })?.model).toBe(
      'kimi-for-coding',
    );
    expect(extractFooterSessionMetrics({ model: 'kimi-for-coding', fallbackNotice: null })?.model).toBe(
      'kimi-for-coding',
    );
    expect(extractFooterSessionMetrics({ model: 'kimi-for-coding', fallbackNotice: ['active'] })?.model).toBe(
      'kimi-for-coding',
    );
    expect(
      extractFooterSessionMetrics({ model: 'kimi-for-coding', fallbackNotice: { kind: 'active', activeModel: 7 } })
        ?.model,
    ).toBe('kimi-for-coding');
  });

  it('returns undefined when no metric field exists, even with a fallback notice', () => {
    expect(
      extractFooterSessionMetrics({ fallbackNotice: { kind: 'active', activeModel: 'deepseek/deepseek-flash' } }),
    ).toBeDefined(); // activeModel alone still counts as a metric
    expect(extractFooterSessionMetrics({ fallbackNotice: { kind: 'resolved' } })).toBeUndefined();
    expect(extractFooterSessionMetrics({})).toBeUndefined();
  });
});
