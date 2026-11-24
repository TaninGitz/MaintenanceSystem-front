// Login history labels (B12b). Codes come from the API (AuthController / utils/cardAdmin.FAIL_REASONS).
export const FAIL_REASON_LABELS: Record<string, string> = {
  UNKNOWN_USER: 'ไม่พบรหัสพนักงาน',
  WRONG_PASSWORD: 'รหัสผ่านผิด',
  UNKNOWN_CARD: 'บัตรที่ไม่รู้จัก',
  REVOKED_CARD: 'บัตรถูกยกเลิก',
  INACTIVE_USER: 'บัญชีปิดใช้งาน',
  INVALID_INPUT: 'ข้อมูลไม่ถูกต้อง',
};

export function failReasonLabel(code: string | null | undefined): string {
  if (!code) return '';
  return FAIL_REASON_LABELS[code] ?? code;
}

export function methodLabel(method: string): string {
  return method === 'card' ? 'บัตร' : method === 'password' ? 'รหัสผ่าน' : method;
}

// "Chrome · Windows" — browsers can't read the PC name, the user agent is the best hint (spec §4.2).
export function shortAgent(ua: string | null | undefined): string {
  if (!ua) return '—';
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : null;
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : null;
  if (!browser && !os) return ua.slice(0, 40);
  return [browser, os].filter(Boolean).join(' · ');
}
