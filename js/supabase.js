/* Supabase remote data loader.
   When Supabase is configured (supabaseUrl set in config.js / TRIBE),
   this tries to load products from the Netlify function.
   The store-side idb.js always defines loadTribeData — this file
   provides loadTribeRemote as an optional upgrade path. */
window.loadTribeRemote = async function(){
  try {
    const r = await fetch('/.netlify/functions/get-public-store');
    if (!r.ok) return null;
    return await r.json();
  } catch (e) { return null; }
};
