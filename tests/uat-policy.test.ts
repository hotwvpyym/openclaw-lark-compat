/**
 * Tests for src/core/uat-policy.ts — UAT（用户访问令牌）安全策略。
 *
 * 覆盖：resolveUatPolicy 默认/覆盖语义、assertUatEnabled、
 * blockedScopes/allowedScopes 判定与优先级、offline_access 豁免、
 * assertScopesAllowed / filterScopesByPolicy，以及两个错误类的结构。
 */

import { describe, expect, it } from 'vitest';
import {
  UatDisabledError,
  UatScopeBlockedError,
  assertScopesAllowed,
  assertUatEnabled,
  filterScopesByPolicy,
  isScopeAllowedByAllowlist,
  isScopeBlocked,
  resolveUatPolicy,
} from '../src/core/uat-policy';

describe('resolveUatPolicy', () => {
  it('returns default enabled policy when accountConfig is undefined', () => {
    const policy = resolveUatPolicy(undefined);
    expect(policy).toEqual({
      enabled: true,
      allowedScopes: undefined,
      blockedScopes: [],
      declared: false,
    });
  });

  it('returns default enabled policy when no uat block is declared', () => {
    const policy = resolveUatPolicy({ uat: undefined });
    expect(policy.enabled).toBe(true);
    expect(policy.declared).toBe(false);
  });

  it('enabled defaults to true when uat block omits it', () => {
    const policy = resolveUatPolicy({ uat: {} });
    expect(policy.enabled).toBe(true);
    expect(policy.declared).toBe(true);
  });

  it('respects explicit enabled=false', () => {
    const policy = resolveUatPolicy({ uat: { enabled: false } });
    expect(policy.enabled).toBe(false);
  });

  it('keeps blockedScopes and dedupes scope lists', () => {
    const policy = resolveUatPolicy({
      uat: {
        allowedScopes: ['a', 'a', 'b'],
        blockedScopes: ['x', 'x'],
      },
    });
    expect(policy.allowedScopes).toEqual(['a', 'b']);
    expect(policy.blockedScopes).toEqual(['x']);
  });

  it('coerces non-array scope fields to defaults', () => {
    const policy = resolveUatPolicy({
      uat: { allowedScopes: 'oops' as unknown as string[], blockedScopes: 42 as unknown as string[] },
    });
    expect(policy.allowedScopes).toBeUndefined();
    expect(policy.blockedScopes).toEqual([]);
  });
});

describe('assertUatEnabled', () => {
  it('does not throw when policy is enabled', () => {
    expect(() => assertUatEnabled(resolveUatPolicy(undefined))).not.toThrow();
  });

  it('throws UatDisabledError when policy disables UAT', () => {
    const policy = resolveUatPolicy({ uat: { enabled: false } });
    expect(() => assertUatEnabled(policy, 'cli_x')).toThrow(UatDisabledError);
  });

  it('UatDisabledError carries code, appId and actionable message', () => {
    const err = new UatDisabledError('cli_x');
    expect(err.code).toBe('UAT_DISABLED');
    expect(err.appId).toBe('cli_x');
    expect(err.name).toBe('UatDisabledError');
    expect(err.message).toContain('uat.enabled=false');
  });
});

describe('isScopeBlocked / isScopeAllowedByAllowlist', () => {
  const policy = resolveUatPolicy({
    uat: { allowedScopes: ['docs:document:copy'], blockedScopes: ['im:message:send'] },
  });

  it('isScopeBlocked matches exact scope only', () => {
    expect(isScopeBlocked(policy, 'im:message:send')).toBe(true);
    expect(isScopeBlocked(policy, 'docs:document:copy')).toBe(false);
  });

  it('allowlist passes declared scopes and rejects others', () => {
    expect(isScopeAllowedByAllowlist(policy, 'docs:document:copy')).toBe(true);
    expect(isScopeAllowedByAllowlist(policy, 'im:chat:read')).toBe(false);
  });

  it('offline_access is exempt from the allowlist but not from blockedScopes', () => {
    expect(isScopeAllowedByAllowlist(policy, 'offline_access')).toBe(true);
    expect(
      isScopeAllowedByAllowlist(resolveUatPolicy({ uat: { blockedScopes: ['offline_access'] } }), 'offline_access'),
    ).toBe(true);
    expect(isScopeBlocked(resolveUatPolicy({ uat: { blockedScopes: ['offline_access'] } }), 'offline_access')).toBe(
      true,
    );
  });

  it('no allowlist declared means every scope is allowed', () => {
    const noAllowlist = resolveUatPolicy({ uat: { blockedScopes: [] } });
    expect(isScopeAllowedByAllowlist(noAllowlist, 'anything:at:all')).toBe(true);
  });
});

describe('assertScopesAllowed', () => {
  it('passes when all scopes satisfy the policy', () => {
    const policy = resolveUatPolicy({
      uat: { allowedScopes: ['a', 'b'], blockedScopes: ['x'] },
    });
    expect(() => assertScopesAllowed(policy, ['a', 'b'], 'cli_x')).not.toThrow();
  });

  it('throws blocked reason for a blockedScopes hit', () => {
    const policy = resolveUatPolicy({ uat: { blockedScopes: ['x'] } });
    try {
      assertScopesAllowed(policy, ['ok', 'x'], 'cli_x');
      expect.unreachable('should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(UatScopeBlockedError);
      const e = err as UatScopeBlockedError;
      expect(e.code).toBe('UAT_SCOPE_BLOCKED');
      expect(e.reason).toBe('blocked');
      expect(e.scope).toBe('x');
      expect(e.appId).toBe('cli_x');
      expect(e.message).toContain('blockedScopes');
    }
  });

  it('throws not_allowed reason for an allowlist violation', () => {
    const policy = resolveUatPolicy({ uat: { allowedScopes: ['a'] } });
    try {
      assertScopesAllowed(policy, ['a', 'zzz'], 'cli_x');
      expect.unreachable('should have thrown');
    } catch (err) {
      const e = err as UatScopeBlockedError;
      expect(e.reason).toBe('not_allowed');
      expect(e.scope).toBe('zzz');
      expect(e.message).toContain('allowedScopes');
    }
  });

  it('blockedScopes takes precedence over allowedScopes', () => {
    const policy = resolveUatPolicy({
      uat: { allowedScopes: ['x'], blockedScopes: ['x'] },
    });
    expect(() => assertScopesAllowed(policy, ['x'])).toThrow(UatScopeBlockedError);
  });

  it('empty scope list always passes', () => {
    const policy = resolveUatPolicy({ uat: { enabled: true, blockedScopes: ['x'] } });
    expect(() => assertScopesAllowed(policy, [])).not.toThrow();
  });
});

describe('filterScopesByPolicy', () => {
  it('splits requested scopes into allowed and blocked sets', () => {
    const policy = resolveUatPolicy({
      uat: { allowedScopes: ['a', 'b'], blockedScopes: ['x'] },
    });
    const { allowed, blocked } = filterScopesByPolicy(policy, ['a', 'x', 'zzz', 'offline_access']);
    expect(allowed).toEqual(['a', 'offline_access']);
    expect(blocked).toEqual(['x', 'zzz']);
  });

  it('returns everything allowed under the default policy', () => {
    const { allowed, blocked } = filterScopesByPolicy(resolveUatPolicy(undefined), ['a', 'b']);
    expect(allowed).toEqual(['a', 'b']);
    expect(blocked).toEqual([]);
  });
});
