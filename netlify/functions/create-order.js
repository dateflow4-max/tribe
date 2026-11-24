const { client, json, verifyAdmin } = require('./_lib');
const { z } = require('zod');

const item = z.object({ id: z.string().uuid(), qty: z.number().int().min(1).max(99), size: z.string().optional() });
const schema = z.object({
  items: z.array(item).min(1).max(50),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  note: z.string().max(500).optional(),
  phone: z.string().max(40).optional(),
  mode: z.enum(['delivery','pickup'])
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
    const { data, error } = await sb.rpc('create_order', {
      p_items: parsed.data.items,
      p_lat: parsed.data.lat,
      p_lng: parsed.data.lng,
      p_note: parsed.data.note || '',
      p_phone: parsed.data.phone || '',
      p_mode: parsed.data.mode
    });
    if (error) return json(500, { error: 'Order failed' }, event.headers.origin);
    return json(200, data, event.headers.origin);
  } catch (e) {
    return json(500, { error: 'Order failed' }, event.headers.origin);
  }
};
" filePath">
C:\Users\user\Documents\trib\netlify\functions\create-order.js