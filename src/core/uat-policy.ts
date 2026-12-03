/** Thrown when a user-token operation is attempted while `uat.enabled === false`. */
export class UatDisabledError extends Error {
  code = 'UAT_DISABLED';
  declare appId?: string;

  constructor(appId?: string) {
    super(
      '用户访问令牌（UAT）已被配置禁用（channels.feishu.uat.enabled=false），拒绝执行用户身份操作。如需恢复，请管理员将该配置改为 true 或删除 uat 配置块。',
    );
    this.appId = appId;
    this.name = 'UatDisabledError';
  }
}

/** Thrown when an operation requires a scope blocked by UAT policy. */
export class UatScopeBlockedError extends Error {
  code = 'UAT_SCOPE_BLOCKED';
  declare scope: string;
  declare reason: 'blocked' | 'not_allowed';
  declare appId?: string;

  constructor(scope: string, reason: 'blocked' | 'not_allowed', appId?: string) {
    super(
      reason === 'blocked'
        ? `用户访问令牌策略已禁止权限 "${scope}"（uat.blockedScopes），拒绝执行该操作。`
        : `用户访问令牌策略未允许权限 "${scope}"（不在 uat.allowedScopes 允许清单内），拒绝执行该操作。`,
    );
    this.scope = scope;
    this.reason = reason;
    this.appId = appId;
    this.name = 'UatScopeBlockedError';
  }
}

/**
 * OAuth infrastructure scope required for device-flow refresh.  Exempt from
 * the `allowedScopes` allowlist check (never from `blockedScopes`).
 */
const POLICY_ALLOWLIST_EXEMPT = new Set(['offline_access']);

/** Effective UAT policy for an account. */
export interface UatPolicy {
  enabled: boolean;
  allowedScopes?: string[];
  blockedScopes: string[];
  declared: boolean;
}

/** Raw `uat` config block shape (channel-level and account-level identical). */
export interface UatConfig {
  enabled?: boolean;
  allowedScopes?: string[];
  blockedScopes?: string[];
}

/**
 * Resolve the effective UAT policy for an account.
 *
 * `accountConfig` must be the **merged** per-account config
 * (`LarkAccount.config` from `getLarkAccount()`), in which account-level
 * `uat` fields already override channel-level fields.
 *
 * Returns the default (enabled, unrestricted) policy when no `uat` block is
 * declared — preserving behavior for configurations that never opted in.
 */
export function resolveUatPolicy(accountConfig: { uat?: UatConfig } | undefined): UatPolicy {
  const uat = accountConfig?.uat;
  if (!uat) {
    return { enabled: true, allowedScopes: undefined, blockedScopes: [], declared: false };
  }
  return {
    enabled: uat.enabled !== false,
    allowedScopes: Array.isArray(uat.allowedScopes) ? [...new Set(uat.allowedScopes)] : undefined,
    blockedScopes: Array.isArray(uat.blockedScopes) ? [...new Set(uat.blockedScopes)] : [],
    declared: true,
  };
}

/** Fail-close when the effective policy disables UAT. */
export function assertUatEnabled(policy: UatPolicy, appId?: string): void {
  if (!policy.enabled) throw new UatDisabledError(appId);
}

/** True when the scope is listed in `blockedScopes`. */
export function isScopeBlocked(policy: UatPolicy, scope: string): boolean {
  return policy.blockedScopes.includes(scope);
}

/** True when the scope satisfies the `allowedScopes` allowlist (if declared). */
export function isScopeAllowedByAllowlist(policy: UatPolicy, scope: string): boolean {
  if (!policy.allowedScopes) return true;
  if (POLICY_ALLOWLIST_EXEMPT.has(scope)) return true;
  return policy.allowedScopes.includes(scope);
}

/**
 * Assert that every scope required by an operation passes the policy.
 *
 * `blockedScopes` is checked first and takes precedence: a scope that is
 * both blocked and allowed is rejected.
 */
export function assertScopesAllowed(policy: UatPolicy, scopes: readonly string[], appId?: string): void {
  for (const scope of scopes)
    if (isScopeBlocked(policy, scope)) throw new UatScopeBlockedError(scope, 'blocked', appId);
  if (policy.allowedScopes) {
    for (const scope of scopes)
      if (!isScopeAllowedByAllowlist(policy, scope)) throw new UatScopeBlockedError(scope, 'not_allowed', appId);
  }
}

/**
 * Split a requested scope list into policy-permitted and policy-prohibited
 * sets.  Used by authorization flows so the device-flow request never asks
 * for scopes the local configuration forbids.
 */
export function filterScopesByPolicy(
  policy: UatPolicy,
  scopes: readonly string[],
): { allowed: string[]; blocked: string[] } {
  const allowed: string[] = [];
  const blocked: string[] = [];
  for (const scope of scopes) {
    if (isScopeBlocked(policy, scope)) blocked.push(scope);
    else if (!isScopeAllowedByAllowlist(policy, scope)) blocked.push(scope);
    else allowed.push(scope);
  }
  return { allowed, blocked };
}
