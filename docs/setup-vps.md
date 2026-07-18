# Настройка VPS (origin-сервер)

Backend, который реально выпускает трафик в интернет. Vercel лишь проксирует к нему.

## Требования
- Зарубежный VPS (не РФ), Ubuntu 22.04 / 24.04, минимум 1 vCPU / 1 GB RAM.
- Открытый порт для XHTTP-инбаунда (в примере — `8080`).

## 1. Базовая подготовка
```bash
apt update && apt upgrade -y
apt install -y curl socat cron ufw
ufw allow 22/tcp
ufw allow 8080/tcp
ufw enable
```

## 2. Установка Xray (фиксированная версия)
Не ставь «последнюю» вслепую — связка XHTTP чувствительна к версиям.
```bash
bash -c "$(curl -L https://github.com/XTLS/Xray-install/raw/main/install-release.sh)" @ install
xray version   # убедись, что >= 1.8.16
```

## 3. Генерация UUID
```bash
xray uuid
# сохрани значение — оно понадобится и на сервере, и в клиенте
```

## 4. Конфиг инбаунда (VLESS + XHTTP)
Отредактируй `/usr/local/etc/xray/config.json`. Минимальный XHTTP-инбаунд:
```json
{
  "inbounds": [
    {
      "port": 8080,
      "protocol": "vless",
      "settings": {
        "clients": [
          { "id": "ВСТАВЬ_СЮДА_UUID" }
        ],
        "decryption": "none"
      },
      "streamSettings": {
        "network": "xhttp",
        "xhttpSettings": {
          "path": "/tun-CHANGE-ME"
        }
      }
    }
  ],
  "outbounds": [
    { "protocol": "freedom" }
  ]
}
```

> TLS на инбаунде **выключен** — трафик от Vercel до origin идёт по HTTP/2,
> шифрование до клиента обеспечивает Vercel (TLS на его стороне).

## 5. Запуск
```bash
systemctl restart xray
systemctl enable xray
systemctl status xray   # должно быть active (running)
```

## 6. Проверка
Локально с сервера XHTTP-эндпоинт должен отвечать на путь `/tun-CHANGE-ME`.
Если Xray поднялся без ошибок в `journalctl -u xray` — переходи к настройке
релея на Vercel.

## Что дальше
[setup-vercel.md](setup-vercel.md) — релей, который спрячет IP этого сервера за
`*.vercel.app`.
