// One native text field over the grid, for the words of a voice. Transport and meter repaints replace the picture below,
// never the focused field or an IME composition in progress. Used by the VOCODER and the SINGER.
import { PAGE_X } from './panel.js';

const edits = new WeakMap();
export const editingText = (app) => edits.has(app);

/**
 * box: { x, y, w, h } in cells of the page (without its frame). still(): the page it belongs to is still there; done(text):
 * called when the text was changed and kept. ENTER keeps, ESC does not; with `lines` ENTER begins a new line.
 */
export function openText(app, { value, max, box, label, still, done, lines = false }) {
  if (edits.has(app)) return null;
  const screen = document.getElementById('screen'), field = document.createElement('textarea');
  field.value = value;
  field.maxLength = max;
  field.inputMode = 'text';
  field.enterKeyHint = lines ? 'enter' : 'done';
  field.autocomplete = 'off';
  field.lang = 'en';
  field.setAttribute('data-vocoder-text', '');
  field.setAttribute('aria-label', label);
  field.style.cssText = 'position:absolute;z-index:4;resize:none;overflow:auto;touch-action:pan-y;' +
    `left:calc(${box.x + PAGE_X} * var(--cw));top:calc(${box.y + 1} * var(--lh));` +
    `width:calc(${box.w} * var(--cw));height:calc(${box.h} * var(--lh));` +
    'font:inherit;line-height:var(--lh);color:var(--hi);background:var(--bg);caret-color:currentColor;' +
    'white-space:pre-wrap;overflow-wrap:anywhere;outline:none;border:0;border-radius:0;padding:0;margin:0;' +
    'user-select:text;-webkit-user-select:text;';
  const finish = (save = true) => {
    if (edits.get(app)?.field !== field) return;
    edits.delete(app);
    document.removeEventListener('pointerdown', outside, true);
    field.remove();
    app.dirty();
    if (save && still() && field.value !== value) return done(field.value);
  };
  // The deck prevents default pointer events, so it needn't cause native blur.
  const outside = e => {
    if (e.target !== field) finish(!e.target.closest?.('[data-key="b"]'));
  };
  edits.set(app, { field, finish, still });
  field.addEventListener('blur', () => finish());
  field.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.isComposing || e.keyCode === 229) return;
    if ((e.key === 'Enter' && !lines) || e.key === 'Escape') {
      e.preventDefault();
      finish(e.key === 'Enter');
    }
  });
  field.addEventListener('beforeinput', e => {
    if (!lines && !e.isComposing && (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph')) {
      e.preventDefault();
      finish();
    }
  });
  document.addEventListener('pointerdown', outside, true);
  screen.appendChild(field);
  // Stay inside the tap / EDIT release so mobile browsers allow keyboard focus.
  field.focus();
  field.setSelectionRange(field.value.length, field.value.length);
  app.dirty();
  return field;
}
/** After a page change or another song: the field closes, the text stays as it was. */
export function syncText(app) {
  const edit = edits.get(app);
  if (edit && !edit.still()) edit.finish(false);
}
