// Names that show on the leaderboard are kept free of foul language and slurs: the word is read with the usual disguises undone (digits and symbols for letters, repeated letters, spaces and dots between letters).
// This is a guard for the obvious words, not a promise to catch every one; the database checks the same list again when the name is saved.

const BAD = ['fuck', 'shit', 'cunt', 'bitch', 'cock', 'dick', 'pussy', 'whore', 'slut', 'bastard', 'asshole', 'arsehole', 'wank', 'twat', 'nigg', 'fagg', 'retard', 'rapist', 'nazi', 'hitler', 'kike', 'spic', 'chink', 'gook', 'tranny', 'coon', 'paki', 'dyke', 'jizz', 'cum', 'tits', 'penis', 'vagina', 'anus', 'porn', 'molest', 'pedo'];
const MAP: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', '$': 's', '!': 'i', '+': 't' };
const squeeze = (s: string): string => s.replace(/(.)\1+/g, '$1');

/** True when the name has no foul word in it. */
export function nameIsClean(name: string): boolean {
  const base = name.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[0134578@$!+]/g, (c) => MAP[c] ?? c);
  const letters = base.replace(/[^a-z]/g, '');
  const words = base.split(/[^a-z]+/).filter(Boolean);
  // short words (cum, coon, spic, anus...) must stand alone as a word, so a name like "Cumberland" or "Scunthorpe" passes; longer ones are found anywhere in the letters
  return !BAD.some((w) => (w.length <= 4 ? words.some((t) => squeeze(t) === squeeze(w) || squeeze(t) === squeeze(w + 's')) : letters.includes(w) || squeeze(letters).includes(squeeze(w))));
}
export const FOUL_NOTE = 'That name will show on the leaderboard: choose another.';
