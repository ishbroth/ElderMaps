// For renderer-check only: the image model is not asked (nothing is charged); the "painting" handed back is the guide that was sent.
const real = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (!String(url).includes('generativelanguage.googleapis.com')) return real(url, init);
  const sent = JSON.parse(init.body).contents[0].parts.find((p) => p.inlineData);
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [sent] } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
};
