/* Supabase remote data loader.
   When Supabase is configured (via Netlify env vars or config.js),
   this tries to load products from the Netlify function.
   The store-side idb.js always defines loadTribeData — this file
   provides loadTribeRemote as an optional upgrade path. */
window.loadTribeRemote = async function(){
  if (location.protocol === 'file:') return null;
  const ac = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ac ? setTimeout(() => ac.abort(), 2500) : null;
  try {
    const r = await fetch('/.netlify/functions/get-public-store', {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      signal: ac ? ac.signal : undefined
    });
    if (!r.ok) return null;
    const data = await r.json();
    if (!data || !Array.isArray(data.rooms) || !Array.isArray(data.products)) return null;
    return data;
  } catch (e) {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
};
