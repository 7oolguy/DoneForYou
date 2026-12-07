// Small self-removing effects for core behaviors (throwing). They draw into
// config.fxLayer(), so in the extension they stay inside Pip's shadow root.
import { config, t as tr } from './config';

function el(css: Partial<CSSStyleDeclaration>) {
  const e = document.createElement('div');
  Object.assign(e.style, { position: 'fixed', pointerEvents: 'none', zIndex: '52' }, css);
  config.fxLayer().appendChild(e);
  return e;
}

/** Soft dust puffs where he hits something. */
export function dust(x: number, y: number) {
  for (let i = 0; i < 4; i++) {
    const s = 10 + Math.random() * 10;
    const p = el({
      left: `${x - s / 2}px`, top: `${y - s / 2}px`, width: `${s}px`, height: `${s}px`, borderRadius: '50%',
      filter: 'blur(1.5px)', background: 'radial-gradient(circle, rgba(161,157,148,0.55), rgba(161,157,148,0) 70%)',
    });
    const dx = (i - 1.5) * 12 + (Math.random() - 0.5) * 6;
    p.animate([
      { transform: 'scale(0.4)', opacity: 0.9 },
      { transform: `translate(${dx}px, ${-6 - Math.random() * 8}px) scale(2.2)`, opacity: 0 },
    ], { duration: 700, easing: 'cubic-bezier(0.2, 0.6, 0.3, 1)' }).onfinish = () => p.remove();
  }
}

/** Speech bubble above an element for a moment. */
export function say(anchor: Element, text: string, ms = 1600) {
  const r = anchor.getBoundingClientRect();
  const b = el({
    whiteSpace: 'nowrap', padding: '6px 10px', borderRadius: '12px', background: '#fffaf2', color: '#1c1b19',
    border: '2px solid #e2572b', font: '700 13px/1.1 system-ui, sans-serif', boxShadow: '0 4px 14px rgba(0,0,0,0.18)',
  });
  text = tr(text);
  b.textContent = text;
  const vw = document.documentElement.clientWidth;
  const bw = b.offsetWidth || text.length * 7 + 20;
  b.style.left = `${Math.min(vw - bw - 6, Math.max(6, r.left + r.width / 2 - bw / 2))}px`;
  b.style.top = `${Math.max(6, r.top - 36)}px`;
  b.animate([{ transform: 'translateY(6px) scale(0.7)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.12 }, { transform: 'none', opacity: 1, offset: 0.85 }, { transform: 'translateY(-4px)', opacity: 0 }],
    { duration: ms, easing: 'ease-out', fill: 'forwards' }).onfinish = () => b.remove();
  return b;
}
