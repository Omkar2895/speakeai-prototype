# SpeakeAI: awaaz se hisaab (voice-first dues for shopkeepers)

Hackathon prototype for Scaler x Wispr "India Runs on Voice" (Round 2).

A shopkeeper speaks in Hindi mixed with English, for example
"Mishra ji ka dedh sau likh lo, Shanivaar tak dega". The app understands the name,
amount and due date, reads it back in Hindi, waits for "Haan" or "Nahi", and only
then writes it to the dues list. It can also record payments, tell a balance, and
prepare a Hindi reminder message that the shopkeeper copies and sends.

## Run it (no keys, no sign-up)

```
docker compose up --build
```

Open http://localhost:3000

Without Docker (Node 18+): `node server.js`

Tests: `node --test tests/parser.test.js`

## What works now

- Voice input (Chrome, needs internet and mic permission) and typed input (any browser).
- Indian number words: dedh, dhai, sawa, sade, paune, sau, hazaar, lakh, in Latin or Devanagari.
- Add dues, record payments, check balance, due dates (weekday, kal, parso, "5 din mein", agle hafte, mahine ke ant).
- Spoken read-back in Hindi and confirm-by-voice, with correction ("nahi, do sau").
- Warning for big amounts, and friendly messages when the mic is blocked, silent, or offline.
- "Aage kya" tab shows the wider plan (bills, certificates, pensions). Those are Planned, not built.

## Honest limits

- Voice recognition and spoken replies use the browser's built-in speech (Chrome). Other browsers use the typed box.
- The parser is rule-based, so unusual phrasing may not be understood. It then asks again instead of guessing.
- Data is stored only in the browser (localStorage). Seed customers are labelled "demo". Reminders are copied, not sent.
- No Wispr API is used. A voice API could later replace the browser speech layer.

## Files

- `public/parser.js`: Hindi/Hinglish understanding (numbers, names, dates, yes/no)
- `public/app.js`: voice, confirm flow, ledger, screens
- `server.js`: tiny static server, no dependencies
- `tests/parser.test.js`: parser tests
