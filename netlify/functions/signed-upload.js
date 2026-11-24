const { client, json, verifyAdmin } = require('./_lib');
const { z } = require('zod');

const schema = z.object({ filename: z.string().min(1).max(120), contentType: z.string().regex(/^image\//) });

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return json(204, {}, event.headers.origin);
  if (event.httpMethod !== 'POST') return json(405, { error: 'Method not allowed' }, event.headers.origin);
  const user = await verifyAdmin(event.headers.authorization);
  if (!user) return json(401, { error: 'Unauthorized' }, event.headers.origin);
  let body;
  try { body = JSON.parse(event.body || '{}'); } catch { return json(400, { error: 'Bad JSON' }, event.headers.origin); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return json(400, { error: 'Invalid input' }, event.headers.origin);
  try {
    const sb = client(true);
    const path = `products/${Date.now()}-${parsed.data.filename.replace(/[^a-zA-Z0-9._-]/g,'')}`;
    const { data, error } = await sb.storage.from('product-images').createSignedUploadUrl(path);
    if (error) return json(500, { error: 'Upload failed' }, event.headers.origin);
    return json(200, { signedUrl: data.signedUrl, path, token: data.token }, event.headers.origin);
  } catch (e) {
    return json(500, { error: 'Upload failed' }, event.headers.origin);
  }
};
" filePath">
C:\Users\user\Documents\trib\netlify\functions\signed-upload.js