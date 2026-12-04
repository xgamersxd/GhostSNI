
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

    // Xray expects /api/proxy/ as the base path.
    // Preserve session ID and sequence segments if present.
    if (incoming.pathname === '/api/proxy') {
      incoming.pathname = '/api/proxy/';
    }

    const target =
      backend.replace(/\/$/, '') +
      incoming.pathname +
      incoming.search;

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
    res.statusCode = 502;
    res.end('relay error: ' + (err?.message || 'unknown'));
  }
}
