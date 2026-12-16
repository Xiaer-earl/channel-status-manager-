# Channel Status Manager

Plugin bot WA buat ngurus status saluran langsung dari chat. Tinggal ketik command ae

Ini hybrid JavaScript + Assembly (WebAssembly). Yang ngobrol sama WhatsApp tetep JS, Assembly-nya (`cs.wat`) kebagian ngitung waktu sama ngecek angka ID.

## Yang lu butuhin

- Node.js
- Bot WA yang pluginnya model ESM (yang pake `handler.command`)
- Baileys yang udah support status saluran (`sendNewsletterStatus` dkk), soalnya belom tentu semua ada
- Nomor bot lu jadi admin di saluran

## Cara pasang

1. Lempar `channel-status.mjs` sama `cs.wat` ke folder `plugins/`. Dua-duanya harus sebelahan.
2. `npm i wabt`
3. Ganti `DEFAULT_CHANNEL` di `channel-status.mjs` pake ID saluran lu
4. Restart bot

## Command

Semua cuma bisa dipake owner.

| Command | Buat apa |
|---|---|
| `.cs halo gais` | posting status teks |
| `.cs caption` (reply foto/video/audio) | posting media |
| `.cscheck` | ngecek boleh posting apa kagak |
| `.cslist` | liat daftar status, bisa `--count`, `--before`, `--after` |
| `.csreact 175 🔥` | kasih react, ganti `off` buat nyabut |
| `.csrevoke 175` | hapus status |
| `.csu` | liat update 24 jam terakhir, bisa `--since` |
| `.csq pertanyaan` (reply gambar) | status tanya jawab |

## Kalo ngadat

- Reply media tapi yang nongol menu bantuan: lu lupa ngetik teks abis `.cs`.
- Reply gambar tapi yang kekirim teks doang: bentuk `m.quoted` di bot lu beda, sesuain dikit di kodenya.


