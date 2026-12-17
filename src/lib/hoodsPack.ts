// A city's neighbourhoods in a small form (so a few hundred cells of a big city weigh a few KB, and the lists can live in the bucket instead of the app).
//   { v: 2, st: [style names], o: [south, west] (1e-5 degrees), h: [[name, south, west, height, width, styleIndex, dir?, id?], ...] }
// south and west are counted from the origin o, height and width from the cell's own south-west corner, all in whole 1e-5 degrees (about a metre). The id is left out when it is the name written as a slug.
// (_tools/pack-hoods.mjs makes the files; supabase/functions/town-legend has the same reader.)

export interface HoodCell { id: string; name: string; south: number; west: number; north: number; east: number; dir?: string; style?: string }

export const slugOf = (s: string): string => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'hood';

type Packed = { v: 2; st: string[]; o: [number, number]; h: (string | number | undefined)[][] };

export function unpackHoods(j: unknown): HoodCell[] {
  const p = j as Packed & { hoods?: HoodCell[] };
  if (p?.v !== 2) return p?.hoods ?? [];
  const U = 1e5;
  return p.h.map((r) => {
    const name = r[0] as string, s = (p.o[0] + (r[1] as number)) / U, w = (p.o[1] + (r[2] as number)) / U;
    const cell: HoodCell = { id: (r[7] as string) || slugOf(name), name, south: +s.toFixed(5), west: +w.toFixed(5), north: +(s + (r[3] as number) / U).toFixed(5), east: +(w + (r[4] as number) / U).toFixed(5), style: p.st[r[5] as number] };
    if (r[6]) cell.dir = r[6] as string;
    return cell;
  });
}

export function packHoods(hoods: HoodCell[]): Packed {
  const U = 1e5, st: string[] = [];
  const o: [number, number] = [Math.round(Math.min(...hoods.map((h) => h.south)) * U), Math.round(Math.min(...hoods.map((h) => h.west)) * U)];
  const h = hoods.map((c) => {
    let si = st.indexOf(c.style ?? 'imperial'); if (si < 0) { st.push(c.style ?? 'imperial'); si = st.length - 1; }
    const s = Math.round(c.south * U), w = Math.round(c.west * U);
    const row: (string | number | undefined)[] = [c.name, s - o[0], w - o[1], Math.round(c.north * U) - s, Math.round(c.east * U) - w, si];
    if (c.dir || c.id !== slugOf(c.name)) { row.push(c.dir ?? 0); if (c.id !== slugOf(c.name)) row.push(c.id); }
    return row;
  });
  return { v: 2, st, o, h };
}
