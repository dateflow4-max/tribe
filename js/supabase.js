window.TRIBE_SUPABASE = window.TRIBE_SUPABASE || {};
window.loadTribeData = async function(){
  const url = window.TRIBE?.supabaseUrl || '';
  const anon = window.TRIBE?.supabaseAnon || '';
  if (!url) return null;
  try {
    const r = await fetch('/.netlify/functions/get-public-store');
    if (!r.ok) return null;
    return await r.json();
  } catch (e) { return null; }
};
" filePath">
C:\Users\user\Documents\trib\js\supabase.js