import { h } from './util.js';

/**
 * In the plain document a project's video is a poster that links to YouTube.
 * Inside a window it becomes the player itself, embedded where the poster was.
 * Returns a function that puts the poster back, for when the window closes.
 */
export function embedVideos(root) {
  const undo = [...root.querySelectorAll('a[data-video]')].map((link) => {
    const player = h('iframe', {
      src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(link.dataset.video)}?rel=0&playsinline=1`,
      title: link.getAttribute('aria-label') || 'Demo video',
      loading: 'lazy',
      allow: 'fullscreen; picture-in-picture; encrypted-media',
      referrerpolicy: 'strict-origin-when-cross-origin',
    });
    link.hidden = true;
    link.after(player);
    return () => { player.remove(); link.hidden = false; };
  });
  return () => undo.forEach((fn) => fn());
}
