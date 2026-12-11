import type { ComponentChildren } from 'preact';
import { Icon } from './Icon';

export function Modal({ title, sub, children, foot, onClose, wide, tone, top, art, artPos }: {
  title?: ComponentChildren; sub?: ComponentChildren; children?: ComponentChildren; foot?: ComponentChildren;
  onClose?: () => void; wide?: boolean; tone?: 'bad' | 'good' | 'calm'; top?: boolean;
  /** a painted plate set beside the text, like an illustration tipped into a book */
  art?: string; artPos?: string;
}) {
  const panel = (
    <>
        {(title || onClose) && (
          <div class="modal-head flex" style="align-items:flex-start;gap:.6rem">
            <div class="f1">
              {sub && <div class="h-sub" style={tone === 'bad' ? 'color:var(--rubric)' : ''}>{sub}</div>}
              {title && <div class="h-title">{title}</div>}
            </div>
            {onClose && <button class="icon-btn" onClick={onClose} aria-label="닫기"><Icon name="close" /></button>}
          </div>
        )}
        <div class="modal-body scroll">{children}</div>
        {foot && <div class="modal-foot">{foot}</div>}
    </>
  );
  return (
    <div class={`scrim${top ? ' at-top' : ''}`} onClick={(e) => { if (e.target === e.currentTarget && onClose) onClose(); }}>
      {art ? (
        <div class="modal paper frame corners has-art">
          <div class="modal-plate"><img src={art} alt="" decoding="async" style={artPos ? `object-position:${artPos}` : ''} onLoad={(e) => (e.currentTarget as HTMLElement).classList.add('in')} /></div>
          <div class="modal-col">{panel}</div>
        </div>
      ) : (
        <div class={`modal paper frame corners ${wide ? 'wide' : ''}`} style={wide ? 'max-width:min(46rem, calc(100vw - 1.5rem))' : ''}>{panel}</div>
      )}
    </div>
  );
}

export function Stepper({ value, min, max, step = 1, onChange }: { value: number; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  return (
    <div class="flex" style="align-items:center;gap:.35rem">
      <button class="btn ghost xs" style="width:2rem" onClick={() => onChange(Math.max(min, value - step))} disabled={value <= min}><Icon name="minus" size="1em" /></button>
      <input
        type="range" min={min} max={Math.max(min, max)} step={1} value={value}
        onInput={(e) => onChange(Number((e.target as HTMLInputElement).value))}
        class="range f1"
      />
      <button class="btn ghost xs" style="width:2rem" onClick={() => onChange(Math.min(max, value + step))} disabled={value >= max}><Icon name="plus" size="1em" /></button>
    </div>
  );
}
