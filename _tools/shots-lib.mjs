import { launch, wait } from './cdp.mjs';
import { sessionItem } from './shots-session.mjs';
export { wait };
/** A signed-in browser at a size (css px, device scale), on a page of the dev server. */
export async function open(w, h, dsf, urlPath = '/', settle = 22000, extra = '') {
  const s = await sessionItem();
  const b = await launch();
  await b.size(w, h, dsf);
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem(${JSON.stringify(s.key)}, ${JSON.stringify(s.value)});localStorage.setItem('eldermaps:promo-wastelandmaps','1');${extra}}catch(e){}` });
  await b.go('http://localhost:5199' + urlPath, settle);
  return b;
}
export const text = (b) => b.eval("document.body.innerText.slice(0,400).replace(/\n/g,' | ')");
