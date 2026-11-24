const { createClient } = require('@supabase/supabase-js');

function client(service=false){
  const url = process.env.SUPABASE_URL;
  const key = service ? process.env.SUPABASE_SERVICE_ROLE_KEY : process.env.SUPABASE_ANON_KEY;
  return createClient(url, key, { auth: { persistSession: false } });
}

function cors(origin){
  const allowed = process.env.SITE_ORIGIN || '*';
  return {
    'Access-Control-Allow-Origin': allowed === '*' ? '*' : allowed,
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  };
}

function json(status, body, origin){
  return { statusCode: status, headers: { 'Content-Type':'application/json', ...cors(origin) }, body: JSON.stringify(body) };
}

async function verifyAdmin(authHeader){
  if(!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7);
  const sb = client(false);
  const { data: { user }, error } = await sb.auth.getUser(token);
  if(error || !user) return null;
  const { data } = await client(true).from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
  return data ? user : null;
}

module.exports = { client, cors, json, verifyAdmin };
" filePath">
C:\Users\user\Documents\trib\netlify\functions\_lib.js