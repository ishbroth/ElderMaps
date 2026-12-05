/**
 * A horse and rider in one solid silhouette, trotting to the right: the picture on the EMBARK button. A man in a riding cap sits upright; a woman has her hair tied back and a long skirt. The
 * button shows the one that matches the character (chosen at signup and in the character edit). Original drawings, one colour (the button's own), the rider blending into the horse.
 */
const HORSE = [
  // the barrel, the back and the rump
  'M74 96 C74 86 84 82 96 84 C110 88 124 84 138 84 C150 84 156 98 152 110 C148 120 138 122 128 120 C116 118 104 120 92 118 C80 116 72 108 74 96 Z',
  // the neck, arched, and the head carried low and forward, with a small ear
  'M84 86 C80 72 72 58 62 50 C58 48 54 50 52 54 L34 74 C32 77 34 80 38 80 L46 78 C50 76 52 72 56 72 C62 78 66 92 74 104 L82 98 Z',
  'M58 53 L58 41 L67 52 Z',
  // the tail, streaming back and down
  'M150 88 C164 86 178 98 184 124 C178 112 170 108 158 108 C154 104 150 98 150 92 Z',
].map((d) => `<path d="${d}"/>`).join('');
const LEGS = [
  // trotting: the near fore lifted and reaching, the far fore planted, the near hind pushing off, the far hind lifted and folded
  'M80 112 L66 128 L56 134',
  'M90 116 L91 136 L89 150',
  'M136 116 L143 134 L137 150',
  'M126 118 L118 132 L106 138',
].map((d) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="6.4" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
const HOOVES = [[56, 134], [89, 150], [137, 150], [106, 138]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.2"/>`).join('');

const MAN = [
  // the body sitting upright in the saddle, an arm to the reins, a leg down the horse's side, the head and a riding cap with its peak to the front
  '<path d="M95 90 L95 64 C96 55 109 55 111 64 L113 90 Z"/>',
  '<path d="M100 68 L86 82" fill="none" stroke="currentColor" stroke-width="6.4" stroke-linecap="round"/>',
  '<path d="M102 90 L98 108 L100 124" fill="none" stroke="currentColor" stroke-width="8.4" stroke-linecap="round" stroke-linejoin="round"/>',
  '<circle cx="103" cy="47" r="7.6"/>',
  '<path d="M93 46 C94 37 112 37 112 46 L96 48 Z"/><path d="M90 47 L97 44 L97 49 Z"/>',
].join('');
const WOMAN = [
  // the body, an arm to the reins, a long skirt flowing down over the horse's side, the head with the hair tied back into a tail
  '<path d="M95 90 L95 64 C96 55 109 55 111 64 L113 90 Z"/>',
  '<path d="M100 68 L86 82" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>',
  '<path d="M95 88 C88 100 86 116 90 130 L113 128 C116 112 112 98 109 88 Z"/>',
  '<circle cx="103" cy="48" r="7.2"/>',
  '<path d="M104 41 C116 38 124 46 122 58 C120 51 116 48 110 49 Z"/>',
].join('');

export default function HorseRider({ className, sex = 'm' }: { className?: string; sex?: 'm' | 'f' }) {
  const rider = sex === 'f' ? WOMAN : MAN;
  // drawn facing left and turned over, so it faces right (the way the rider rides)
  return (
    <svg className={className} viewBox="30 20 160 138" aria-hidden="true" fill="currentColor" stroke="none"
      dangerouslySetInnerHTML={{ __html: `<g transform="translate(220 0) scale(-1 1)">${HORSE}${LEGS}${HOOVES}<g transform="translate(103 90) scale(1.16) translate(-103 -90)">${rider}</g></g>` }} />
  );
}
