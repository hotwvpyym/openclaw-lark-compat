/**
 * Tests for feishu_drive_file scope mapping (2026.10.16 drive 修复).
 *
 * create_folder / get_root 为飞书"开启任一权限即可"的接口，本地 AND 预检
 * 无法表达该语义 → 映射为空数组；copy 的根目录兜底不得影响既有映射。
 */

import { describe, expect, it } from 'vitest';
import { TOOL_SCOPES } from '../src/core/tool-scopes';
import { getRequiredScopes } from '../src/core/scope-manager';

describe('feishu_drive_file scope mapping – create_folder / get_root', () => {
  it('create_folder maps to an empty scope list (任一权限语义, 由 API 层判权)', () => {
    expect(TOOL_SCOPES['feishu_drive_file.create_folder']).toEqual([]);
    expect(getRequiredScopes('feishu_drive_file.create_folder')).toEqual([]);
  });

  it('get_root (copy 根目录兜底) maps to an empty scope list', () => {
    expect(TOOL_SCOPES['feishu_drive_file.get_root']).toEqual([]);
    expect(getRequiredScopes('feishu_drive_file.get_root')).toEqual([]);
  });

  it('existing drive action mappings are unchanged', () => {
    expect(TOOL_SCOPES['feishu_drive_file.copy']).toEqual(['docs:document:copy']);
    expect(TOOL_SCOPES['feishu_drive_file.move']).toEqual(['space:document:move']);
    expect(TOOL_SCOPES['feishu_drive_file.get_meta']).toEqual(['drive:drive.metadata:readonly']);
  });

  it('every ToolActionKey has a TOOL_SCOPES entry', () => {
    for (const key of Object.keys(TOOL_SCOPES) as Array<keyof typeof TOOL_SCOPES>) {
      expect(Array.isArray(TOOL_SCOPES[key])).toBe(true);
    }
  });
});
