# Настройка клиента

Подойдёт любой клиент с поддержкой XHTTP-транспорта: Hiddify, v2rayNG, Nekoray,
v2rayN, Streisand и др.

## Параметры подключения
| Поле | Значение |
|---|---|
| Address (IP) | `76.76.21.21` (Anycast-IP Vercel из whitelist) |
| Port | `443` |
| Protocol | VLESS |
| UUID | из `xray uuid` на VPS |
| Network / Transport | **xhttp** |
| Path | `/tun-CHANGE-ME` (тот же, что на сервере) |
| TLS | on |
| SNI | `your-app-xxxx.vercel.app` (домен твоего Vercel-проекта) |
| Host | `your-app-xxxx.vercel.app` |

## VLESS-ссылка
Готовый шаблон (подставь свои `UUID`, `PATH`, `DOMAIN`):
```
vless://UUID@76.76.21.21:443?encryption=none&security=tls&type=xhttp&path=%2Ftun-CHANGE-ME&host=DOMAIN&sni=DOMAIN#whitelist-tunnel
```
Такую ссылку большинство клиентов импортируют по одному тапу (или через QR-код —
сгенерируй QR из этой строки любым генератором).

## TUN-режим
Включи режим VPN/TUN в клиенте (Hiddify просит разрешение на VPN-профиль при
первом запуске). В TUN-режиме пакеты буферизуются на момент кратких
переподключений — это заметно ровнее, чем системный прокси.

## Split-tunneling
Обязательно настрой раздельную маршрутизацию, чтобы не жечь лимит Vercel на
трафике, которому тоннель не нужен. См. [split-tunneling.md](split-tunneling.md).
