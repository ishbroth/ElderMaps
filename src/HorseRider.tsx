/** A horse and rider seen from the side, galloping to the right: the picture on the EMBARK button. An original vector drawing in one colour (the button's own). */
export default function HorseRider({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 -6 72 46" aria-hidden="true" fill="currentColor" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
      {/* the banner on its lance */}
      <path d="M40 9 L62 -4" fill="none" strokeWidth="1.4" />
      <path d="M58 -3.4 L70 -5 L66 0.4 L69 4.5 L56.5 3 Z" strokeWidth="0.6" />
      {/* tail and the back legs */}
      <path d="M12 15 C6 14 3 18 1.5 26 C5 22.5 8.5 21.5 13 21.5 Z" strokeWidth="0.8" />
      <path d="M17 24 L11 29.5 L5 28.5 M23 25 L23.5 32 L27.5 37.5" fill="none" strokeWidth="2.6" />
      {/* the body, the neck and the head */}
      <path d="M12 17 C12 12 20 11.5 30 12 C38 12.4 43 14 45.5 17 C45.5 22.5 41 25 35 25 L21 25 C15 25 12 22 12 17 Z" strokeWidth="0.8" />
      <path d="M41.5 15 L47.5 6.5 L49 4 L51.5 4.4 L57.5 8.8 C59.2 10 59 12.4 57 12.8 L54.5 13 L52 15 L47.5 21.5 Z" strokeWidth="0.8" />
      <path d="M49.2 4.2 L50 0.8 L52.2 4.2 Z" strokeWidth="0.6" />
      <path d="M43 11 C41.5 8 40 6.5 38 6" fill="none" strokeWidth="1.5" />
      {/* the front legs */}
      <path d="M41 23.5 L48 27.5 L53.5 25.5 M37 25 L40.5 31 L36.5 36.5" fill="none" strokeWidth="2.6" />
      {/* the rider: leaning forward, a cloak streaming behind, a helm with a plume, an arm on the lance (each set off from the horse by a thin dark edge) */}
      <path d="M30 13 L33 21 L36 29" fill="none" stroke="#1b2026" strokeWidth="4.2" />
      <path d="M30 13 L33 21 L36 29" fill="none" strokeWidth="2.2" />
      <path d="M30 12.5 C25 11.5 20 14 17.5 18.5 L29 15.5 Z" stroke="#1b2026" strokeWidth="1.1" opacity="0.8" />
      <path d="M29.5 12.5 L33.5 3.8 L38.2 5.2 L36.8 13 Z" stroke="#1b2026" strokeWidth="1.1" />
      <path d="M36 6.5 L41 10.5" fill="none" stroke="#1b2026" strokeWidth="4" />
      <path d="M36 6.5 L41 10.5" fill="none" strokeWidth="2" />
      <circle cx="37" cy="1.6" r="2.8" stroke="#1b2026" strokeWidth="1.1" />
      <path d="M34.5 -0.4 C31.5 -3.6 29 -3 27.5 -1 C30 -1.5 32 -0.4 33.5 1.6 Z" stroke="#1b2026" strokeWidth="0.8" />
    </svg>
  );
}
