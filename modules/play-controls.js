// The animation's Play / Pause and Stop buttons, over the top left corner of
// a plot: the visualizer's (animation.js) and an embedded plot's
// (embed/embed.js). play-controls.css styles them. They only show what they
// are told and report clicks: the animation is the caller's.

const PLAY_ICONS = `
  <svg class="icon-play" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg>
  <svg class="icon-pause" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z" /></svg>`;
const STOP_ICON = `
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 5h14v14H5z" /></svg>`;

function button(doc, label, icons) {
  const el = doc.createElement('button');
  el.type = 'button';
  el.className = 'play-controls-button';
  el.setAttribute('aria-label', label);
  el.innerHTML = icons;
  return el;
}

// onPlayPause(): the Play / Pause button was pressed. onStop(): Stop was.
// doc: the document the buttons are made in.
// Returns the element to put over the plot and sync, which shows a state.
export function createPlayControls({ onPlayPause, onStop, doc = document }) {
  const playButton = button(doc, 'Play', PLAY_ICONS);
  const stopButton = button(doc, 'Stop', STOP_ICON);
  stopButton.disabled = true;
  playButton.addEventListener('click', () => onPlayPause());
  stopButton.addEventListener('click', () => onStop());

  const element = doc.createElement('div');
  element.className = 'play-controls';
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', 'Animation');
  element.append(playButton, stopButton);

  return {
    element,

    // playing: the animation runs, so the first button pauses it.
    // canPlay: there is a plot to animate. canStop: not every point is shown.
    sync({ playing, canPlay = true, canStop }) {
      playButton.classList.toggle('is-playing', playing);
      playButton.setAttribute('aria-label', playing ? 'Pause' : 'Play');
      playButton.disabled = !canPlay;
      stopButton.disabled = !canStop;
    }
  };
}
