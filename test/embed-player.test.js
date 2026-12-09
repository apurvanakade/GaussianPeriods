import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlayer } from '../modules/embed/player.js';

// A player of a plot of n points over 1000 ms, with a loop whose frames the
// test runs by hand. frames: every onFrame(k); ends: the number of onEnd().
function setup({ n = 10, reduced = false } = {}) {
  const frames = [];
  const loops = [];
  let ends = 0;
  let changes = 0;
  const player = createPlayer({
    target: {},
    count: () => n,
    onFrame: (k) => frames.push(k),
    onChange: () => changes++,
    onEnd: () => ends++,
    duration: 1000,
    createLoop(options) {
      const loop = { options, destroyed: false, destroy: () => (loop.destroyed = true) };
      loops.push(loop);
      if (reduced && options.honorReducedMotion) options.still(0);
      return loop;
    }
  });
  return {
    player,
    frames,
    loops,
    get ends() {
      return ends;
    },
    get changes() {
      return changes;
    },
    // Run a frame of the current loop at loop time `time`.
    frame: (time) => loops.at(-1).options.frame(time)
  };
}

test('a player shows every point until it plays', () => {
  const { player, frames, loops } = setup();
  assert.equal(player.k, 0);
  assert.equal(player.playing, false);
  assert.deepEqual(frames, []);
  assert.equal(loops.length, 0);
});

test('play shows the first point at once, then the share of the plot the time played covers', () => {
  const t = setup();
  t.player.play();
  assert.equal(t.player.playing, true);
  assert.deepEqual(t.frames, [1]);
  assert.equal(t.loops[0].options.immediate, false);

  t.frame(5000); // the run counts from its first frame
  t.frame(5250);
  t.frame(5500);
  assert.deepEqual(t.frames, [1, 1, 3, 6]);
  assert.equal(t.player.k, 6);
  assert.equal(t.ends, 0);
});

test('a run that reaches the last point shows the whole plot, stops and reports its end', () => {
  const t = setup();
  t.player.play();
  t.frame(0);
  t.frame(950);
  assert.equal(t.player.k, 0);
  assert.equal(t.player.playing, false);
  assert.equal(t.frames.at(-1), 0);
  assert.equal(t.ends, 1);
  assert.equal(t.loops[0].destroyed, true);
});

test('pause keeps the points shown, and play carries on from there', () => {
  const t = setup();
  t.player.play();
  t.frame(100);
  t.frame(500); // 400 ms played: 5 points
  t.player.pause();
  assert.equal(t.player.playing, false);
  assert.equal(t.player.k, 5);
  assert.equal(t.loops[0].destroyed, true);

  t.player.play();
  assert.equal(t.loops.length, 2);
  t.frame(9000); // a new loop's clock: still 400 ms played
  assert.equal(t.player.k, 5);
  t.frame(9200);
  assert.equal(t.player.k, 7);
});

test('stop shows every point, and the next play starts from the first', () => {
  const t = setup();
  t.player.play();
  t.frame(0);
  t.frame(500);
  t.player.stop();
  assert.equal(t.player.k, 0);
  assert.equal(t.player.playing, false);
  assert.equal(t.frames.at(-1), 0);
  assert.equal(t.ends, 0);

  t.player.play();
  t.frame(0);
  assert.equal(t.player.k, 1);
});

test('play does nothing with no plot, or while playing', () => {
  const empty = setup({ n: 0 });
  empty.player.play();
  assert.equal(empty.player.playing, false);
  assert.equal(empty.loops.length, 0);

  const t = setup();
  t.player.play();
  t.player.play();
  assert.equal(t.loops.length, 1);
});

test('a run that honors reduced motion shows the whole plot instead', () => {
  const t = setup({ reduced: true });
  t.player.play({ honorReducedMotion: true });
  assert.equal(t.player.playing, false);
  assert.equal(t.player.k, 0);
  assert.equal(t.frames.at(-1), 0);
  assert.equal(t.loops[0].destroyed, true);
});

test('a run the reader asked for plays with reduced motion too', () => {
  const t = setup({ reduced: true });
  t.player.play();
  assert.equal(t.loops[0].options.honorReducedMotion, false);
  assert.equal(t.player.playing, true);
});

test('reduced motion turned on during an honoring run shows the whole plot', () => {
  const t = setup();
  t.player.play({ honorReducedMotion: true });
  t.frame(0);
  t.frame(300);
  t.loops[0].options.still(300);
  assert.equal(t.player.playing, false);
  assert.equal(t.player.k, 0);
  assert.equal(t.ends, 0);
});

test('the controls are told of each change', () => {
  const t = setup();
  t.player.play();
  const afterPlay = t.changes;
  assert.ok(afterPlay > 0);
  t.player.pause();
  assert.ok(t.changes > afterPlay);
});
