/**
 * TactilePicker.js — Custom In-Game Dropdown Picker (Replaces Native <select>)
 * ---------------------------------------------------------------------------
 * Avoids jarring native OS pickers inside immersive web games, with smart
 * upward/downward viewport flip and outside-click dismissal.
 */

let _pickerStylesInjected = false;
let _globalDismissBound = false;

export function injectTactilePickerStyles() {
  if (_pickerStylesInjected || typeof document === 'undefined') return;
  _pickerStylesInjected = true;

  const style = document.createElement('style');
  style.id = 'toy-engine-tactile-picker-styles';
  style.textContent = `
.toy-picker {
  position: relative;
  width: 100%;
}
.toy-picker-trigger {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 11px;
  border-radius: 6px;
  border: 1px solid rgba(154, 180, 172, 0.34);
  background: rgba(9, 15, 14, 0.92);
  color: #e6f0ec;
  font-size: 13px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.14s ease, background 0.14s ease;
}
.toy-picker-trigger:hover,
.toy-picker.open .toy-picker-trigger {
  border-color: var(--toy-accent, #f59e0b);
  background: rgba(16, 25, 23, 0.96);
}
.toy-picker-idx {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  font-weight: 800;
  color: var(--toy-accent, #f59e0b);
  flex-shrink: 0;
}
.toy-picker-label {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.toy-picker-chevron {
  display: inline-flex;
  color: #93b0a7;
  transition: transform 0.18s ease;
}
.toy-picker.open .toy-picker-chevron {
  transform: rotate(180deg);
  color: var(--toy-accent, #f59e0b);
}
.toy-picker-menu {
  position: absolute;
  left: 0;
  right: 0;
  top: calc(100% + 5px);
  z-index: 90;
  max-height: 220px;
  overflow-y: auto;
  border-radius: 7px;
  border: 1px solid rgba(154, 180, 172, 0.42);
  background: rgba(10, 16, 16, 0.98);
  box-shadow: 0 16px 36px rgba(0, 0, 0, 0.85);
  padding: 4px;
  display: none;
}
.toy-picker.open .toy-picker-menu {
  display: block;
}
.toy-picker.open-up .toy-picker-menu {
  top: auto;
  bottom: calc(100% + 5px);
}
.toy-picker-opt {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 9px;
  border: none;
  border-radius: 5px;
  background: transparent;
  color: #cddbd6;
  font-size: 12.5px;
  text-align: left;
  cursor: pointer;
}
.toy-picker-opt:hover {
  background: rgba(245, 158, 11, 0.14);
  color: #fef3c7;
}
.toy-picker-opt.selected {
  background: rgba(245, 158, 11, 0.22);
  color: #fde68a;
  font-weight: 700;
}
.toy-picker-opt-idx {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 10.5px;
  color: #88a49c;
  flex-shrink: 0;
}
.toy-picker-opt-text {
  flex: 1;
}
.toy-picker-opt-mark {
  opacity: 0;
  color: var(--toy-accent, #f59e0b);
}
.toy-picker-opt.selected .toy-picker-opt-mark {
  opacity: 1;
}
`;
  document.head.appendChild(style);
}

function ensureGlobalDismiss() {
  if (_globalDismissBound || typeof document === 'undefined') return;
  _globalDismissBound = true;
  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest?.('.toy-picker')) return;
    document.querySelectorAll('.toy-picker.open').forEach((el) => {
      el.classList.remove('open', 'open-up');
      el.querySelector('.toy-picker-trigger')?.setAttribute('aria-expanded', 'false');
    });
  });
}

export function mountTactilePicker(
  container,
  { options = [], initialValue = 0, onChange = null, onInteract = null, scrollContainerSelector = '.toy-safe-modal-scroll' } = {}
) {
  injectTactilePickerStyles();
  ensureGlobalDismiss();

  let currentValue = initialValue;
  container.classList.add('toy-picker');
  container.innerHTML = `
    <button class="toy-picker-trigger" type="button" aria-haspopup="listbox" aria-expanded="false">
      <span class="toy-picker-idx"></span>
      <span class="toy-picker-label"></span>
      <span class="toy-picker-chevron" aria-hidden="true">
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M4 6l4 4 4-4" />
        </svg>
      </span>
    </button>
    <div class="toy-picker-menu" role="listbox">
      ${options
        .map(
          (o, idx) => `
        <button class="toy-picker-opt ${o.value === currentValue ? 'selected' : ''}" type="button" role="option" data-val="${o.value}" aria-selected="${o.value === currentValue}">
          <span class="toy-picker-opt-idx">${String(idx + 1).padStart(2, '0')}</span>
          <span class="toy-picker-opt-text">${o.label}</span>
          <span class="toy-picker-opt-mark" aria-hidden="true">
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3.5 8.5l3 3 6-6.5" />
            </svg>
          </span>
        </button>`
        )
        .join('')}
    </div>
  `;

  const trigger = container.querySelector('.toy-picker-trigger');
  const idxEl = container.querySelector('.toy-picker-idx');
  const labelEl = container.querySelector('.toy-picker-label');
  const menu = container.querySelector('.toy-picker-menu');

  const syncDisplay = () => {
    const selIdx = Math.max(0, options.findIndex((o) => String(o.value) === String(currentValue)));
    const sel = options[selIdx] || options[0] || { label: '' };
    idxEl.textContent = `[${String(selIdx + 1).padStart(2, '0')}]`;
    labelEl.textContent = sel.label;
    menu.querySelectorAll('.toy-picker-opt').forEach((btn) => {
      const isSel = String(btn.dataset.val) === String(currentValue);
      btn.classList.toggle('selected', isSel);
      btn.setAttribute('aria-selected', String(isSel));
    });
  };

  const close = () => {
    container.classList.remove('open', 'open-up');
    trigger.setAttribute('aria-expanded', 'false');
  };

  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    const wasOpen = container.classList.contains('open');
    document.querySelectorAll('.toy-picker.open').forEach((other) => {
      if (other !== container) {
        other.classList.remove('open', 'open-up');
        other.querySelector('.toy-picker-trigger')?.setAttribute('aria-expanded', 'false');
      }
    });
    onInteract?.();
    if (wasOpen) {
      close();
      return;
    }
    const rect = trigger.getBoundingClientRect();
    const scrollBox = scrollContainerSelector ? trigger.closest(scrollContainerSelector) : null;
    const containerBottom = scrollBox
      ? Math.min(window.innerHeight, scrollBox.getBoundingClientRect().bottom)
      : window.innerHeight;
    const spaceBelow = containerBottom - rect.bottom;
    container.classList.toggle('open-up', spaceBelow < 210 && rect.top > 180);
    container.classList.add('open');
    trigger.setAttribute('aria-expanded', 'true');
  });

  menu.querySelectorAll('.toy-picker-opt').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const raw = btn.dataset.val;
      const matched = options.find((o) => String(o.value) === raw);
      currentValue = matched ? matched.value : raw;
      onInteract?.();
      syncDisplay();
      close();
      onChange?.(currentValue);
    });
  });

  syncDisplay();
  return {
    getValue: () => currentValue,
    setValue(val) {
      currentValue = val;
      syncDisplay();
    },
    close,
  };
}
