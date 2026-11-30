const { client, cors, json } = require('./_lib');

exports.handler = async (event) => {
  const origin = event.headers?.origin;
  const noCatalog = () => ({ statusCode: 204, headers: { ...cors(origin), 'Cache-Control': 'no-store' }, body: '' });
  if (event.httpMethod === 'OPTIONS') return noCatalog();
  if (event.httpMethod !== 'GET') return json(405, { error: 'Method not allowed' }, origin);
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) return noCatalog();
  try {
    const sb = client(false);
    const { data, error } = await sb.rpc('get_public_store').abortSignal(AbortSignal.timeout(1800));
    if (!error && data) return json(200, data, origin);
  } catch (e) {}
  console.warn('Remote catalog unavailable; using the bundled storefront catalog.');
  return noCatalog();
};
