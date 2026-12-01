// The deploy's version (index.html <meta name="build">, filled in by scripts/stamp.mjs in the Pages workflow). Every
// generated file the page loads gets ?v=<version>, so a normal reload after a deploy fetches the new files instead of
// reusing cached ones from the last version (GitHub Pages lets browsers cache them for 10 minutes or longer).
export const V = document.querySelector('meta[name=build]')?.content || '';
export const u = p => (V && !V.startsWith('__') ? `${p}?v=${V}` : p);
