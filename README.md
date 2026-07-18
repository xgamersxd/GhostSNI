# whitelist-tunnel

**Русский** | [English](#english)

Технический разбор того, почему Anycast-IP крупных CDN оказываются в «белых списках»
мобильных операторов РФ, и практический гайд по настройке **личного** тоннеля,
который этим пользуется.

> **Дисклеймер.** Это разбор для образовательных целей и для настройки доступа
> к информации для себя лично. Это не «новый протокол» и не «прорыв» — под капотом
> давно известные вещи (VLESS, XHTTP-транспорт, domain fronting). Ценность здесь —
> в честном объяснении одного конкретного наблюдения про источник whitelist-IP.
> Использование VPN частными лицами в РФ законом не запрещено; за коммерческое
> предоставление средств обхода блокировок ответственность другая — см. раздел
> «Границы применимости».

---

## TL;DR

- В режиме «белых списков» (когда у мобильного оператора доступны только
  Яндекс/Госуслуги/банки) блокировка идёт по **IP** и частично по **SNI**, а не
  по всему подряд.
- Anycast-IP крупных CDN (в т.ч. Vercel — `76.76.21.21`) де-факто проходят, потому
  что на них висит слишком много легального контента, чтобы банить IP целиком.
- Блокировать при этом можно **точечно по SNI** конкретного домена — что регулятор
  и делает (в реестре полно точечно заблокированных `*.vercel.app`).
- Значит защита строится не на «неуязвимости IP», а на том, что **домен можно
  сменить за 30 секунд**, а конкретный SNI ещё не в реестре.

Это и есть весь механизм. Ниже — почему так, и как собрать это для себя.

---

## Чем это отличается от типовых гайдов

Большинство русскоязычных гайдов по обходу whitelist используют как источник
whitelist-IP **отечественные облака** (VK Cloud, Yandex Cloud) — их IP в белых
списках, потому что это российские сервисы, от которых зависят легальные сайты.

Наблюдение этого репозитория: **глобальный CDN (Vercel) даёт тот же эффект по
другой причине** — его Anycast-IP в whitelist не как «отечественный сервис», а как
инфраструктура, коллатеральный ущерб от блокировки которой слишком велик. Это не
делает подход принципиально новым, но это другой класс источника IP, который в
русскоязычных гайдах пока почти не описан именно в таком разрезе.

---

## Как это работает

```
Клиент (телефон)                                            Твой VPS
   |  TLS, SNI = your-app.vercel.app                        (за границей)
   |  IP назначения = 76.76.21.21  <- в белом списке            |
   v                                                            |
[ Мобильный оператор ] — видит только «HTTPS к разрешённому IP» |
   |                                                            |
   v                                                            |
[ Vercel Edge ] — по SNI понимает, какой проект;               |
   |  rewrite/relay проксирует запрос на origin ---------------+
   v
[ Интернет ]
```

Ключевой момент: оператор видит зашифрованный трафик к «хорошему» IP с «обычным»
SNI. Куда он на самом деле летит — решает уже Vercel, а не оператор.

---

## Важные технические ограничения (грабли, на которые уже наступили другие)

Это самое полезное в репозитории — то, что стоит знать **до** сборки, а не после.

### 1. На Vercel Edge работает только XHTTP
WebSocket, gRPC, TCP, mKCP, QUIC и **Reality на Vercel Edge не работают** —
ограничение runtime платформы. Поэтому:
- транспорт — **только XHTTP** (нужен Xray >= 1.8.16 на VPS);
- идея «добавить Reality поверх Vercel» технически невозможна — это
  взаимоисключающие вещи.

### 2. Двойной учёт трафика на Hobby-плане
На бесплатном плане Vercel **каждый байт считается дважды** (клиент<->Vercel и
Vercel<->origin). То есть реальный лимит вдвое меньше номинального. При исчерпании
квоты аккаунт встаёт на **Pause на 30 дней** — соединения просто перестают
работать. Планируй трафик из расчёта «половина от номинала».

### 3. Фиксируй версию Xray
Связка XHTTP свежая, между минорными версиями Xray-core бывают регрессии
(зафиксированный баг: XHTTP+Reality сломался между `v26.6.27` -> `v26.7.11`).
В гайде ниже версия зафиксирована намеренно — не ставь «просто последнюю».

### 4. Split-tunneling обязателен
Гонять весь трафик через тоннель — быстро съесть лимит. Через тоннель должно идти
только то, что реально нужно (заблокированное), остальное — напрямую. См.
[docs/split-tunneling.md](docs/split-tunneling.md).

---

## Гайд: личный тоннель

Пошагово, для одного человека. Настраивается один раз.

1. **VPS за границей.** Любой зарубежный провайдер. Минимум 1 vCPU / 1 GB RAM.
2. **Xray с XHTTP-инбаундом** на VPS. См. [docs/setup-vps.md](docs/setup-vps.md).
3. **Релей на Vercel** — проксирует твой SNI на origin. См.
   [relay/](relay/) и [docs/setup-vercel.md](docs/setup-vercel.md).
4. **Клиент** (Hiddify / v2rayNG / Nekoray / любой с поддержкой XHTTP) —
   импортируешь конфиг. См. [docs/setup-client.md](docs/setup-client.md).

---

## Границы применимости

Этот репозиторий описывает настройку **для личного использования**. Сознательно
не входит в скоуп:

- **Раздача как сервиса другим людям / продажа.** Технически это возможно, но
  (а) нарушает ToS Vercel — коммерческое использование Hobby запрещено, аккаунты
  банятся, а API для автосоздания новых аккаунтов у Vercel нет, так что «пул»
  требует ручного труда и постоянно деградирует; (б) в РФ за предоставление
  средств обхода блокировок другим — иная правовая плоскость, чем личное
  использование. Поэтому скриптов массового деплоя и subscription-раздачи здесь
  нет намеренно.
- **«Неблокируемость».** Domain fronting через крупные CDN уже закрывали
  (Google Cloud и AWS отключили его в 2018 под давлением регуляторов). Здесь
  это работает, пока Vercel не в фокусе — это вопрос времени, а не гарантия.

---

## Предшественники и контекст

Честный список того, что уже существовало до этого репозитория:

- `vercel-xhttp-relay` / `Vercel-XHTTP` / `SNI-XHTTP` — готовые XHTTP-релеи на
  Vercel Edge (появились независимо, примерно в то же время).
- `kort0881/russia-whitelist` — обсуждение обхода whitelist через VK Cloud.
- Экосистема Xray/sing-box — VLESS, XHTTP, subscription-форматы существуют годами.

Этот репозиторий не претендует на первенство — он систематизирует конкретный
случай (CDN как источник whitelist-IP) и грабли, честно указывая источники.

## Лицензия

MIT. Делай что хочешь, ответственность на тебе.

<br>

---

<a name="english"></a>
# whitelist-tunnel (English)

[Русский](#whitelist-tunnel) | **English**

A technical write-up on why the Anycast IPs of large CDNs end up inside the
"whitelists" of Russian mobile carriers, plus a practical guide to setting up a
**personal** tunnel that takes advantage of it.

> **Disclaimer.** This is an educational write-up and a guide for setting up
> information access for yourself. It is not a "new protocol" or a "breakthrough" —
> under the hood these are long-known building blocks (VLESS, the XHTTP transport,
> domain fronting). The value here is an honest explanation of one specific
> observation about the *source* of a whitelisted IP. Personal VPN use is not
> prohibited for individuals in Russia; providing circumvention tools to others
> commercially is a different legal matter — see "Scope and limits".

---

## TL;DR

- In "whitelist mode" (when a mobile carrier only allows Yandex / Gosuslugi /
  banks) blocking happens by **IP** and partially by **SNI**, not indiscriminately.
- The Anycast IPs of large CDNs (including Vercel — `76.76.21.21`) effectively get
  through, because too much legitimate content sits on them to ban the IP wholesale.
- Blocking is instead done **surgically by SNI** for a specific domain — which the
  regulator does (the registry is full of point-blocked `*.vercel.app` domains).
- So the protection isn't "IP invulnerability" — it's that a **domain can be
  swapped in 30 seconds**, while a given SNI isn't in the registry yet.

That's the whole mechanism. Below: why it works, and how to build it for yourself.

---

## How it differs from typical guides

Most Russian-language whitelist-bypass guides use **domestic clouds** (VK Cloud,
Yandex Cloud) as the source of a whitelisted IP — their IPs are whitelisted because
they're Russian services that legitimate sites depend on.

This repo's observation: **a global CDN (Vercel) produces the same effect for a
different reason** — its Anycast IP is whitelisted not as a "domestic service" but
as infrastructure whose collateral blocking damage is too large. This doesn't make
the approach fundamentally new, but it's a different *class* of IP source that
Russian-language guides have barely covered in this specific framing.

---

## How it works

```
Client (phone)                                              Your VPS
   |  TLS, SNI = your-app.vercel.app                        (abroad)
   |  destination IP = 76.76.21.21  <- whitelisted             |
   v                                                            |
[ Mobile carrier ] — only sees "HTTPS to an allowed IP"        |
   |                                                            |
   v                                                            |
[ Vercel Edge ] — resolves the project by SNI;                 |
   |  rewrite/relay proxies the request to origin -------------+
   v
[ Internet ]
```

Key point: the carrier sees encrypted traffic to a "good" IP with an "ordinary"
SNI. Where it actually goes is decided by Vercel, not the carrier.

---

## Important technical limits (rakes others already stepped on)

The most useful part of the repo — things worth knowing **before** you build, not
after.

### 1. Only XHTTP works on Vercel Edge
WebSocket, gRPC, TCP, mKCP, QUIC and **Reality do not work on Vercel Edge** — a
platform runtime limitation. Therefore:
- transport is **XHTTP only** (needs Xray >= 1.8.16 on the VPS);
- "adding Reality on top of Vercel" is technically impossible — mutually exclusive.

### 2. Double traffic accounting on the Hobby plan
On Vercel's free plan **every byte is counted twice** (client<->Vercel and
Vercel<->origin). So your real limit is half the nominal one. When the quota runs
out the account is **paused for 30 days** — connections simply stop. Plan your
traffic assuming "half the nominal cap".

### 3. Pin the Xray version
The XHTTP stack is young; there are regressions between minor Xray-core versions
(a documented bug: XHTTP+Reality broke between `v26.6.27` -> `v26.7.11`). The guide
pins a version on purpose — don't just install "latest".

### 4. Split-tunneling is mandatory
Routing all traffic through the tunnel burns the quota fast. Only what actually
needs it (blocked resources) should go through the tunnel; everything else goes
direct. See [docs/split-tunneling.md](docs/split-tunneling.md).

---

## Guide: personal tunnel

Step by step, for a single person. Configured once.

1. **A VPS abroad.** Any non-Russian provider. Minimum 1 vCPU / 1 GB RAM.
2. **Xray with an XHTTP inbound** on the VPS. See [docs/setup-vps.md](docs/setup-vps.md).
3. **A relay on Vercel** proxying your SNI to origin. See [relay/](relay/) and
   [docs/setup-vercel.md](docs/setup-vercel.md).
4. **A client** (Hiddify / v2rayNG / Nekoray / anything with XHTTP support) —
   import the config. See [docs/setup-client.md](docs/setup-client.md).

---

## Scope and limits

This repo describes a **personal-use** setup. Deliberately out of scope:

- **Redistribution as a service / selling.** Technically possible, but (a) it
  violates Vercel's ToS — commercial use of the Hobby plan is forbidden, accounts
  get banned, and Vercel has no API to auto-create new accounts, so any "pool"
  requires manual work and constantly degrades; (b) in Russia, providing
  circumvention tools to others is a different legal plane than personal use. So
  there are intentionally no mass-deploy or subscription-distribution scripts here.
- **"Unblockability".** Domain fronting via large CDNs has been shut down before
  (Google Cloud and AWS disabled it in 2018 under regulatory pressure). This works
  while Vercel isn't in focus — a matter of time, not a guarantee.

---

## Prior art and context

An honest list of what already existed before this repo:

- `vercel-xhttp-relay` / `Vercel-XHTTP` / `SNI-XHTTP` — ready-made XHTTP relays on
  Vercel Edge (appeared independently, around the same time).
- `kort0881/russia-whitelist` — discussion of whitelist bypass via VK Cloud.
- The Xray/sing-box ecosystem — VLESS, XHTTP, subscription formats have existed for
  years.

This repo doesn't claim to be first — it systematizes one specific case (a CDN as a
whitelisted-IP source) and the rakes, citing sources honestly.

## License

MIT. Do what you want; the responsibility is yours.
