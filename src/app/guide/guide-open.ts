import { ApplicationRef, EnvironmentInjector, createComponent } from '@angular/core';

// B20 — the only thing a "วิธีใช้งาน" button touches. Keep the import dynamic at the call site:
//   const { openGuide } = await import('../guide/guide-open');
// so the viewer + screenshots data stay out of the initial bundle (budget 550 kB).
// The viewer is mounted on <body>: a parent with transform/backdrop-blur would otherwise
// become the containing block of its `fixed` overlay (§8).
let open = false;

export async function openGuide(
  appRef: ApplicationRef,
  injector: EnvironmentInjector,
  auth: { hasPermission(code: string): boolean } | null,
  url: string,
): Promise<void> {
  if (open) return;
  open = true;
  const returnFocus = document.activeElement as HTMLElement | null;
  try {
    const { GuideViewerComponent } = await import('./guide-viewer.component');
    const ref = createComponent(GuideViewerComponent, { environmentInjector: injector });
    ref.instance.auth = auth;
    ref.instance.url = url;
    ref.instance.closed.subscribe(() => {
      appRef.detachView(ref.hostView);
      ref.destroy();
      open = false;
      returnFocus?.focus();
    });
    document.body.appendChild(ref.location.nativeElement);
    appRef.attachView(ref.hostView);
  } catch (e) {
    open = false;
    throw e;
  }
}
