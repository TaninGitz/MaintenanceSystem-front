import { Guide } from './guide.types';
import { NavGroup } from '../shared/nav-links';

// B20 — which guide topics a viewer sees, and which one to open first for the current page.

type Auth = { hasPermission(code: string): boolean };

/** null auth = signed out → public topics only. Permission is any-of, like NavLink. */
export function visibleGuides(guides: Guide[], auth: Auth | null): Guide[] {
  return guides.filter((g) => {
    if (g.public) return true;
    if (!auth) return false;
    if (!g.permission) return true;
    const codes = Array.isArray(g.permission) ? g.permission : [g.permission];
    return codes.some((c) => auth.hasPermission(c));
  });
}

const segments = (path: string) => path.split(/[?#]/)[0].split('/').filter(Boolean);

/**
 * Id of the topic whose `routes` match the url (Router.url — no base href), or null.
 * A pattern with fewer `:param` segments wins, so `/app/repairs/new` beats `/app/repairs/:id`.
 */
export function guideForUrl(guides: Guide[], url: string): string | null {
  const parts = segments(url);
  let best: { id: string; params: number } | null = null;
  for (const g of guides) {
    for (const route of g.routes ?? []) {
      const pat = segments(route);
      if (pat.length !== parts.length) continue;
      if (!pat.every((p, i) => p.startsWith(':') || p === parts[i])) continue;
      const params = pat.filter((p) => p.startsWith(':')).length;
      if (!best || params < best.params) best = { id: g.id, params };
    }
  }
  return best?.id ?? null;
}

/**
 * Permissions of a button rather than a page (not in the menu) that a guide topic may be gated on —
 * e.g. only REQUESTER_LEAD may confirm / rework, while every requester can open the line page.
 * Each must exist in the API's utils/rbacMatrix.js.
 */
export const ACTION_PERMISSIONS = ['repair.confirm'];

/** Every permission code the menu uses — with ACTION_PERMISSIONS, what validateGuides accepts for Guide.permission. */
export function navPermissions(groups: NavGroup[]): string[] {
  const all = groups.flatMap((g) => g.links).flatMap((l) => (l.permission ? ([] as string[]).concat(l.permission) : []));
  return [...new Set(all)];
}
