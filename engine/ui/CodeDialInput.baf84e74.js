/**
 * CodeDialInput.js — Zero-UGC Mechanical Rotary Code Dial + Preset Pills
 * ----------------------------------------------------------------------
 * Compliant replacement for <input type="text"> on Bilibili Toy (which prohibits
 * unmoderated free-text UGC inputs). Lets players dial share/challenge codes
 * (e.g. "B4-K9X2") using tactile stepper wheels or one-tap preset pills.
 */
import { CODE_ALPHABET } from '../core/SeededRNG.5c4c471a.js';

let _stylesInjected = false;

export function injectCodeDialStyles() {
  if (_stylesInjected || typeof document === 'undefined') return;
  _stylesInjected = true;

  const style = document.createElement('style');
  style.id = 'toy-engine-code-dial-styles';
  style.textContent = `
.toy-code-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}
.toy-code-preset-pill {
  padding: 5px 9px;
  border-radius: 5px;
  border: 1px solid rgba(154, 180, 172, 0.34);
  background: rgba(14, 21, 20, 0.85);
  color: #cbd7d3;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  transition: border-color 0.14s ease, background 0.14s ease, color 0.14s ease;
}
.toy-code-preset-pill:hover {
  border-color: var(--toy-accent, #f59e0b);
  background: rgba(245, 158, 11, 0.16);
  color: #fde68a;
}
.toy-code-dial-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px;
  border-radius: 7px;
  background: rgba(5, 10, 9, 0.92);
  border: 1px solid rgba(154, 180, 172, 0.36);
  box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.78);
}
.toy-code-dial-prefix {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 16px;
  font-weight: 800;
  color: var(--toy-accent, #f59e0b);
  letter-spacing: 0.06em;
  flex-shrink: 0;
}
.toy-code-dial-slots {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(var(--dial-cols, 4), 1fr);
  gap: 6px;
}
.toy-code-dial-slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  background: rgba(20, 29, 28, 0.92);
  border: 1px solid rgba(154, 180, 172, 0.34);
  border-radius: 5px;
  overflow: hidden;
}
.toy-dial-step {
  width: 100%;
  height: 22px;
  border: none;
  background: rgba(255, 255, 255, 0.04);
  color: #93b0a7;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.12s ease, color 0.12s ease;
}
.toy-dial-step:hover {
  background: rgba(245, 158, 11, 0.22);
  color: #fde68a;
}
.toy-dial-char {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 30px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 17px;
  font-weight: 800;
  color: #e9d5ff;
  background: rgba(7, 11, 11, 0.85);
  border-top: 1px solid rgba(154, 180, 172, 0.18);
  border-bottom: 1px solid rgba(154, 180, 172, 0.18);
}
.toy-dial-submit {
  flex: 0 0 auto;
  padding: 8px 14px;
  border-radius: 6px;
  border: 1px solid rgba(245, 158, 11, 0.6);
  background: linear-gradient(180deg, #d97706, #b45309);
  color: #fffbeb;
  font-weight: 800;
  font-size: 13px;
  cursor: pointer;
}
`;
  document.head.appendChild(style);
}

export function createCodeDialInput(
  container,
  {
    prefix = 'G1-',
    length = 4,
    alphabet = CODE_ALPHABET,
    presets = [],
    initialCode = '',
    submitLabel = '确认',
    onChange = null,
    onSubmit = null,
    onStepSound = null,
  } = {}
) {
  injectCodeDialStyles();
  const indices = new Array(length).fill(0);
  const cleanPrefix = String(prefix || '');
  const prefixStripRe = new RegExp(`^${cleanPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');

  container.innerHTML = `
    ${presets.length ? '<div class="toy-code-presets"></div>' : ''}
    <div class="toy-code-dial-bar">
      ${cleanPrefix ? `<span class="toy-code-dial-prefix">${cleanPrefix}</span>` : ''}
      <div class="toy-code-dial-slots" style="--dial-cols:${length}"></div>
      ${onSubmit ? `<button class="toy-dial-submit" type="button">${submitLabel}</button>` : ''}
    </div>
  `;

  const slotsEl = container.querySelector('.toy-code-dial-slots');
  const presetsEl = container.querySelector('.toy-code-presets');
  const submitBtn = container.querySelector('.toy-dial-submit');

  const getCode = () => `${cleanPrefix}${indices.map((idx) => alphabet[idx]).join('')}`;

  const renderSlots = () => {
    slotsEl.innerHTML = indices
      .map(
        (charIdx, slotIdx) => `
        <div class="toy-code-dial-slot" data-slot="${slotIdx}">
          <button class="toy-dial-step" data-slot="${slotIdx}" data-dir="1" type="button" aria-label="上一字符">▲</button>
          <span class="toy-dial-char">${alphabet[charIdx]}</span>
          <button class="toy-dial-step" data-slot="${slotIdx}" data-dir="-1" type="button" aria-label="下一字符">▼</button>
        </div>`
      )
      .join('');

    slotsEl.querySelectorAll('.toy-dial-step').forEach((btn) => {
      btn.addEventListener('click', () => {
        const s = Number(btn.dataset.slot);
        const dir = Number(btn.dataset.dir);
        indices[s] = (indices[s] + dir + alphabet.length) % alphabet.length;
        onStepSound?.();
        renderSlots();
        onChange?.(getCode());
      });
    });
  };

  const setCode = (rawCode) => {
    const body = String(rawCode || '').replace(prefixStripRe, '').toUpperCase().slice(0, length);
    for (let i = 0; i < length; i++) {
      const idx = alphabet.indexOf(body[i] || alphabet[0]);
      indices[i] = idx >= 0 ? idx : 0;
    }
    renderSlots();
    onChange?.(getCode());
  };

  if (presetsEl && presets.length) {
    presetsEl.innerHTML = presets
      .map(
        (p) =>
          `<button class="toy-code-preset-pill" data-code="${p.code}" type="button">${p.label} · ${p.code}</button>`
      )
      .join('');
    presetsEl.querySelectorAll('.toy-code-preset-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        onStepSound?.();
        setCode(btn.dataset.code);
      });
    });
  }

  if (submitBtn && onSubmit) {
    submitBtn.addEventListener('click', () => onSubmit(getCode()));
  }

  setCode(initialCode || (presets[0] ? presets[0].code : ''));

  return {
    getCode,
    setCode,
    destroy() {
      container.innerHTML = '';
    },
  };
}
