const { client, json } = require('./_lib');
const { z } = require('zod');

const schema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  subtotal: z.number().min(0)
});

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return json(204, {}, event.headers.origin);
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' }, event.headers.origin);
  let body;
  try { body = JSON.parse(event.body || '{}'); } catch { return json(400, { error: 'Bad JSON' }, event.headers.origin); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return json(400, { error: 'Invalid input' }, event.headers.origin);
  try {
    const sb = client(false);
    const { data, error } = await sb.rpc('calc_delivery_fee', { p_lat: parsed.data.lat, p_lng: parsed.data.lng, p_subtotal: parsed.data.subtotal });
    if (error) return json(500, { error: 'Fee calc failed' }, event.headers.origin);
    return json(200, data, event.headers.origin);
  } catch (e) {
    return json(500, { error: 'Fee calc failed' }, event.headers.origin);
  }
};
" filePath">
C:\Users\user\Documents\trib\netlify\functions\calc-fee.js