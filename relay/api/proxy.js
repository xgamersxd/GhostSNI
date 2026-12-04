// Минимальный XHTTP-релей на Vercel (Node.js runtime).
// Стримит тело запроса на origin (твой Xray XHTTP-инбаунд) и обратно.
//
// НАСТРОЙКА: задай origin через переменную окружения XRAY_BACKEND_URL, например:
//   vercel env add XRAY_BACKEND_URL production
//   значение: http://ТВОЙ_IP_VPS:8080
//
// Путь запроса (/tun-...) передаётся как есть — он должен совпадать с path
// XHTTP-инбаунда на сервере.

export const config = { runtime: 'nodejs' };

export default async function handler(req, res) {
  const backend = process.env.XRAY_BACKEND_URL;
  if (!backend) {
    res.statusCode = 500;
    res.end('XRAY_BACKEND_URL is not set');
    return;
  }
  
  console.log('[RELAY] incoming req.url:', req.url);
  console.log('[RELAY] incoming pathname:', incoming.pathname);
  
  const target = backend.replace(/\/$/, '') + req.url;
  
  console.log('[RELAY] upstream target:', target);
  
  try {
    const upstream = await fetch(target, {
      method: req.method,
      headers: { ...req.headers, host: undefined },
      body: req.method === 'GET' || req.method === 'HEAD' ? undefined : req,
      duplex: 'half',
    });

    res.statusCode = upstream.status;
    upstream.headers.forEach((value, key) => {
      if (key.toLowerCase() !== 'content-length') res.setHeader(key, value);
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
    res.end('relay error: ' + (err && err.message ? err.message : 'unknown'));
  }
}
