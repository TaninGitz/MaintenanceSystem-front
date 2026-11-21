// Line-stop alert sound (B10, spec §9.1) — three short beeps made with WebAudio, so there is no
// audio file to ship. Browsers only allow sound after the person has touched the page once; until
// then this silently does nothing (the toast still shows).
let ctx: AudioContext | null = null;

export function playBeep() {
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.15, t0 + i * 0.3);
      gain.gain.setValueAtTime(0, t0 + i * 0.3 + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0 + i * 0.3);
      osc.stop(t0 + i * 0.3 + 0.2);
    }
  } catch {
    /* no audio on this device */
  }
}
