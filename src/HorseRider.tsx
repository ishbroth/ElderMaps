/**
 * The horse and rider on the EMBARK button: a realistic silhouette trotting to the right, a man in a riding cap or a woman with her hair tied back and a long skirt, whichever the character is. The picture
 * (public/rider/icon-m.webp, icon-f.webp, made by _tools/gen-rider-icon.mjs) is a mask: the button's own colour shows through it.
 */
export default function HorseRider({ className, sex = 'm' }: { className?: string; sex?: 'm' | 'f' }) {
  const url = `url(${import.meta.env.BASE_URL}rider/icon-${sex === 'f' ? 'f' : 'm'}.webp)`;
  return <span className={className} aria-hidden="true" style={{ display: 'block', width: '100%', height: '100%', backgroundColor: 'currentColor', WebkitMaskImage: url, maskImage: url, WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', WebkitMaskPosition: 'center', maskPosition: 'center', WebkitMaskSize: 'contain', maskSize: 'contain' }} />;
}
