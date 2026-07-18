# relay/

Edge-релей для Vercel. Два способа проксирования — выбери один.

## Способ A: rewrite (проще)
Файл `vercel.json` — правило rewrite на origin. Подставь:
- `/tun-CHANGE-ME` → твой реальный путь XHTTP (в двух местах);
- `CHANGE_ME_VPS_IP` → IP твоего VPS;
- порт `8080` → порт твоего XHTTP-инбаунда, если отличается.

Затем:
```bash
npx vercel --prod
```

## Способ B: функция-релей (гибче, для стриминга)
Файл `api/proxy.js` — релей на Node.js runtime. Origin задаётся через переменную
окружения (не хардкодь IP в коде):
```bash
vercel env add XRAY_BACKEND_URL production
# значение: http://ТВОЙ_IP_VPS:8080
npx vercel --prod
```
При этом способе `vercel.json` с rewrite не нужен (или оставь только маршрут на
функцию).

## После деплоя
Vercel выдаст домен `your-app-xxxx.vercel.app` — это SNI/Host для клиента.
См. [../docs/setup-client.md](../docs/setup-client.md).

## Примечание про ToS
Проксирование стороннего трафика через Vercel — серая зона по их Acceptable Use
Policy, а коммерческое использование Hobby-плана прямо запрещено. Этот релей — для
личного использования. Раздача как сервиса не поддерживается намеренно (см.
корневой README, раздел «Границы применимости»).
