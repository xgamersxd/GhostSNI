
export const config = { runtime: 'nodejs' };

export default async function handler(req, res) {
  const backend = process.env.XRAY_BACKEND_URL;

  if (!backend) {
    res.statusCode = 500;
    res.end('XRAY_BACKEND_URL is not set');
    return;
  }

  try {
    const incoming = new URL(req.url, 'http://localhost');

    // Vercel передаёт исходный вложенный путь через __xray_path.
  const xrayPath = incoming.searchParams.get('__xray_path');
  
  let upstreamPath = incoming.pathname;
  
  if (xrayPath !== null) {
    upstreamPath = '/api/proxy/' + xrayPath;
    incoming.searchParams.delete('__xray_path');
  }
  
  // Удаляем служебный параметр, добавленный Vercel Rewrite.
  incoming.searchParams.delete('path');
  
  if (upstreamPath === '/api/proxy') {
    upstreamPath = '/api/proxy/';
  }
  
  const query = incoming.searchParams.toString();

    const target =
      backend.replace(/\/$/, '') +
      upstreamPath +
      (query ? '?' + query : '');

    /// console.log('[RELAY] incoming:', req.url);
    /// console.log('[RELAY] upstream:', target);

    const headers = { ...req.headers };
    delete headers.host;

    const upstream = await fetch(target, {
      method: req.method,
      headers,
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : req,
      duplex: 'half',
    });

    res.statusCode = upstream.status;

    upstream.headers.forEach((value, key) => {
      if (key.toLowerCase() !== 'content-length') {
        res.setHeader(key, value);
      }
    });

    if (upstream.body) {
      const reader = upstream.body.getReader();

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(Buffer.from(value));
      }
    }

    res.end();
  } catch (err) {
    console.error('[RELAY] error:', err);

    res.statusCode = 502;
    res.end('relay error: ' + (err?.message || 'unknown'));
  }
}
