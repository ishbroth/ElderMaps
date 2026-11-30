// A page for looking at the stairwells in every style (development only: /?stairtest).
import { CELL, P } from '../lib/houseLayout';
import { StairDefs, StairShell, UStairShell, stairPal } from '../StairArt';

const STYLES = ['nordic', 'imperial', 'breton', 'hlaalu', 'redoran', 'telvanni', 'velothi', 'argonian', 'redguard', 'altmer', 'khajiit', 'bosmer', 'oblivion', 'orcish', 'dwarven'];
export default function StairArtTest() {
  const corners = [P(0, 0, -120), P(CELL, 0, 125), P(CELL, CELL, -120), P(0, CELL, 125), P(0, 0, 125), P(CELL, CELL, 125)];
  const x0 = Math.min(...corners.map((c) => c[0])) - 10, y0 = Math.min(...corners.map((c) => c[1])) - 10, w = Math.max(...corners.map((c) => c[0])) - x0 + 20, h = Math.max(...corners.map((c) => c[1])) - y0 + 20;
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 900, background: '#16130f', overflow: 'auto', display: 'flex', flexWrap: 'wrap', gap: 6, padding: 6 }}>
      {STYLES.flatMap(() => [['down', false], ['up', false], ['down', true]] as const).map(([way, u], i) => {
        const s = STYLES[Math.floor(i / 3)], pal = stairPal(s);
        return (
          <div key={i} style={{ color: '#ddd', font: '11px sans-serif', width: 300 }}>
            {s} {u ? 'U ' : ''}{way}
            <svg width={300} height={300 * h / w} viewBox={`${x0} ${y0} ${w} ${h}`} style={{ background: '#0b0a08' }}>
              <StairDefs style={s} />{u ? <UStairShell col={0} row={0} level={0} face="l" way={way} entry={0} pal={pal} /> : <StairShell col={0} row={0} level={0} face="l" way={way} pal={pal} />}
            </svg>
          </div>
        );
      })}
    </div>
  );
}
