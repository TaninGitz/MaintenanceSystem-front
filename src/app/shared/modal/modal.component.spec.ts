import { TestBed } from '@angular/core/testing';
import { ModalComponent } from './modal.component';

describe('ModalComponent backdrop close', () => {
  function setup() {
    TestBed.configureTestingModule({ imports: [ModalComponent] });
    const fixture = TestBed.createComponent(ModalComponent);
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const backdrop = root.querySelector('div.fixed') as HTMLElement;
    // not firstElementChild: cdkTrapFocus puts its hidden anchor divs around the panel
    const panel = backdrop.querySelector('div[cdktrapfocus]') as HTMLElement;
    let closed = 0;
    fixture.componentInstance.close.subscribe(() => closed++);
    return { backdrop, panel, closed: () => closed };
  }

  const fire = (el: HTMLElement, type: string) => el.dispatchEvent(new MouseEvent(type, { bubbles: true }));

  it('closes on a real backdrop click (press + release on backdrop)', () => {
    const { backdrop, closed } = setup();
    fire(backdrop, 'mousedown');
    fire(backdrop, 'click');
    expect(closed()).toBe(1);
  });

  it('stays open when a text drag starts inside the panel and ends on the backdrop', () => {
    const { backdrop, panel, closed } = setup();
    fire(panel, 'mousedown');
    fire(backdrop, 'click'); // browser targets the common ancestor = backdrop
    expect(closed()).toBe(0);
  });

  // Regression: the handler was an assignment expression; Angular calls preventDefault() when a
  // template listener returns false → mousedown inside the panel was cancelled → inputs could
  // not be focused with the mouse (every modal).
  it('does not cancel mousedown inside the panel (inputs must take focus)', () => {
    const { panel } = setup();
    const input = document.createElement('input');
    panel.appendChild(input);
    const e = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    input.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(false);
  });

  it('does not cancel mousedown on the backdrop either', () => {
    const { backdrop } = setup();
    const e = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    backdrop.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(false);
  });

  it('stays open on clicks inside the panel', () => {
    const { panel, closed } = setup();
    fire(panel, 'mousedown');
    fire(panel, 'click');
    expect(closed()).toBe(0);
  });
});
