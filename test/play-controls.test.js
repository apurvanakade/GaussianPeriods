import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlayControls } from '../modules/play-controls.js';

// As much of a document as createPlayControls uses.
function fakeElement() {
  const classes = new Set();
  const listeners = {};
  return {
    attributes: {},
    children: [],
    disabled: false,
    classList: {
      toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)),
      contains: (name) => classes.has(name)
    },
    setAttribute(name, value) {
      this.attributes[name] = value;
    },
    addEventListener(type, listener) {
      listeners[type] = listener;
    },
    append(...children) {
      this.children.push(...children);
    },
    click: () => listeners.click()
  };
}

function controls() {
  const calls = [];
  const made = createPlayControls({
    onPlayPause: () => calls.push('playPause'),
    onStop: () => calls.push('stop'),
    doc: { createElement: fakeElement }
  });
  const [play, stop] = made.element.children;
  return { ...made, play, stop, calls };
}

test('the controls are a Play and a Stop button, with nothing to stop yet', () => {
  const { element, play, stop } = controls();
  assert.equal(element.className, 'play-controls');
  assert.equal(element.children.length, 2);
  assert.equal(play.attributes['aria-label'], 'Play');
  assert.equal(stop.attributes['aria-label'], 'Stop');
  assert.equal(play.disabled, false);
  assert.equal(stop.disabled, true);
});

test('a click on a button is reported', () => {
  const { play, stop, calls } = controls();
  play.click();
  stop.click();
  assert.deepEqual(calls, ['playPause', 'stop']);
});

test('sync shows Pause while playing and Play otherwise', () => {
  const { sync, play, stop } = controls();
  sync({ playing: true, canStop: true });
  assert.equal(play.attributes['aria-label'], 'Pause');
  assert.ok(play.classList.contains('is-playing'));
  assert.equal(play.disabled, false);
  assert.equal(stop.disabled, false);

  sync({ playing: false, canStop: true });
  assert.equal(play.attributes['aria-label'], 'Play');
  assert.ok(!play.classList.contains('is-playing'));
  assert.equal(stop.disabled, false);
});

test('sync disables Play with no plot and Stop with every point shown', () => {
  const { sync, play, stop } = controls();
  sync({ playing: false, canPlay: false, canStop: false });
  assert.equal(play.disabled, true);
  assert.equal(stop.disabled, true);
});
