/** el('a.button', { href }, 'text', child) */
export function el(spec, attrs = {}, ...children) {
  const [tag, ...classes] = spec.split('.');
  const node = document.createElement(tag);
  if (classes.length) node.className = classes.join(' ');
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'style') node.style.cssText = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...children.flat().filter((c) => c != null && c !== false));
  return node;
}

export const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const external = (url) => /^https?:/i.test(url);
export const link = (label, url, cls = 'a.button') =>
  el(cls, { href: url, target: external(url) && '_blank', rel: external(url) && 'noopener' }, label);

// 14 x 12 pixel icons
const ART = {
  tape: ['', '##############', '#............#', '#.####..####.#', '#.#..#..#..#.#', '#.#..#..#..#.#', '#.####..####.#', '#............#', '#.##########.#', '#.##########.#', '##############', ''],
  photo: ['', '....#####.....', '##############', '#............#', '#....####....#', '#...##..##.#.#', '#...#....#...#', '#...#....#...#', '#...##..##...#', '#....####....#', '##############', ''],
  insta: ['..##########..', '.#..........#.', '#.........##.#', '#....####.##.#', '#...#....#...#', '#...#....#...#', '#...#....#...#', '#...#....#...#', '#....####....#', '#............#', '.#..........#.', '..##########..'],
  article: ['', '##############', '#............#', '#.####.#####.#', '#.####.......#', '#.####.#####.#', '#............#', '#.##########.#', '#............#', '#.##########.#', '#............#', '##############'],
  about: ['.....####.....', '....######....', '....######....', '....######....', '.....####.....', '......##......', '..##########..', '.############.', '.############.', '.##.######.##.', '.##.######.##.', ''],
  page: ['..########....', '..#......##...', '..#.####.###..', '..#........#..', '..#.######.#..', '..#........#..', '..#.######.#..', '..#........#..', '..#.####...#..', '..#........#..', '..##########..', ''],
  mail: ['', '##############', '##..........##', '#.##......##.#', '#...##..##...#', '#.....##.....#', '#............#', '#............#', '#............#', '##############', '', ''],
  code: ['', '##############', '#............#', '#.#..........#', '#..#.........#', '#...#........#', '#..#.........#', '#.#...####...#', '#............#', '##############', '.....####.....', '...########...'],
  flip: ['.........#....', '.........##...', '..##########..', '.###########..', '.#.......##...', '.#.......#....', '....#.......#.', '...##.......#.', '..###########.', '..##########..', '...##.........', '....#.........'],
};
export function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 14 12');
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', ART[name].flatMap((row, y) => [...row].map((c, x) => (c === '#' ? `M${x} ${y}h1v1h-1z` : ''))).join(''));
  path.setAttribute('fill', 'currentColor');
  svg.append(path);
  return svg;
}
