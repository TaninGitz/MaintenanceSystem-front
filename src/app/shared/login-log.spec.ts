import { describe, expect, it } from 'vitest';
import { FAIL_REASON_LABELS, failReasonLabel, methodLabel, shortAgent } from './login-log';

describe('login log helpers (B12b)', () => {
  it('Thai label for every API fail reason; unknown passes through', () => {
    expect(Object.keys(FAIL_REASON_LABELS)).toEqual(['UNKNOWN_USER', 'WRONG_PASSWORD', 'UNKNOWN_CARD', 'REVOKED_CARD', 'INACTIVE_USER', 'INVALID_INPUT']);
    expect(failReasonLabel('UNKNOWN_CARD')).toBe('บัตรที่ไม่รู้จัก');
    expect(failReasonLabel('X')).toBe('X');
    expect(failReasonLabel(null)).toBe('');
  });

  it('method label', () => {
    expect(methodLabel('card')).toBe('บัตร');
    expect(methodLabel('password')).toBe('รหัสผ่าน');
  });

  it('shortAgent: browser · OS from a user agent', () => {
    expect(shortAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36')).toBe('Chrome · Windows');
    expect(shortAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0')).toBe('Edge · Windows');
    expect(shortAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1')).toBe('Safari · iOS');
    expect(shortAgent('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36')).toBe('Chrome · Android');
    expect(shortAgent('node')).toBe('node');
    expect(shortAgent(null)).toBe('—');
  });
});
