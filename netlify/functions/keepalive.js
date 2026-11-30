const { client } = require('./_lib');

exports.handler = async () => {
  try {
    const sb = client(false);
    // Touch the database so Supabase doesn't pause the project
    const { error } = await sb.from('settings').select('id').limit(1);
    if (error) throw error;
    return { statusCode: 200, body: 'keepalive ok' };
  } catch (e) {
    return { statusCode: 500, body: e.message };
  }
};
