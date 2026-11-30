import { Component, EventEmitter, Input, Output } from '@angular/core';
import { normalizeHHmm } from '../calendar-day';

// Two 24-hour HH:mm fields "เริ่ม – สิ้นสุด" (B15). Typed text is tidied on blur ('1330' → '13:30');
// 24:00 = end of the day. The API validates the range itself (end after start, same day).
// Usage: <app-time-range [(start)]="form.start" [(end)]="form.end" />
@Component({
  selector: 'app-time-range',
  standalone: true,
  template: `
    <div class="flex items-center gap-2">
      <input
        class="field w-20 px-2 text-center font-mono"
        inputmode="numeric"
        maxlength="5"
        placeholder="HH:mm"
        [attr.aria-label]="label + ' เวลาเริ่ม'"
        [class.!border-danger]="bad(start)"
        [value]="start"
        (input)="startChange.emit(asText($event))"
        (blur)="startChange.emit(tidy(start))"
      />
      <span class="text-muted">–</span>
      <input
        class="field w-20 px-2 text-center font-mono"
        inputmode="numeric"
        maxlength="5"
        placeholder="HH:mm"
        [attr.aria-label]="label + ' เวลาสิ้นสุด'"
        [class.!border-danger]="bad(end)"
        [value]="end"
        (input)="endChange.emit(asText($event))"
        (blur)="endChange.emit(tidy(end))"
      />
    </div>
  `,
})
export class TimeRangeComponent {
  @Input() start = '';
  @Input() end = '';
  @Input() label = 'ช่วงหยุด';
  @Output() startChange = new EventEmitter<string>();
  @Output() endChange = new EventEmitter<string>();

  asText(ev: Event) {
    return (ev.target as HTMLInputElement).value;
  }
  tidy(v: string) {
    return normalizeHHmm(v) ?? v;
  }
  bad(v: string) {
    return v.trim() !== '' && normalizeHHmm(v) == null;
  }
}
