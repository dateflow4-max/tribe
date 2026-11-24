const { client, json } = require('./_lib');
const { z } = require('zod');

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return json(204, {}, event.headers.origin);
  try {
    const sb = client(false);
    const { data, error } = await sb.rpc('get_public_store');
    if (error) return json(500, { error: 'Failed to load store' }, event.headers.origin);
    return json(200, data, event.headers.origin);
  } catch (e) {
    return json(500, { error: 'Failed to load store' }, event.headers.origin);
  }
};
" filePath">
C:\Users\user\Documents\trib\netlify\functions\get-public-store.js