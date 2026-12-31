# PointsWala

A points wallet for local shops: customers earn points on each bill and redeem them for a discount at the same shop.

This repository holds the customer and the shopkeeper screens, in English and Hindi. They run on sample data for now.

## Run it

```
npm install
npm run dev
```

Sign in with any 10-digit mobile number and any 4-digit code. Tap "I own a shop" for the shopkeeper's side. The yellow bar at the top opens the demo options, where you can switch sides, turn the signal off and see the sample PINs. With the two sides open in two tabs, a discount approved in one shows up in the other.

| Command | What it does |
| --- | --- |
| `npm run build` | Builds the app as plain files in `out/`, ready for Capacitor to bundle |
| `npm run preview:build` | Packs the same screens into one HTML file for sharing |
| `npm run preview:site` | The same file, opening on the website home page |
| `npm test` | Checks the points rules and the sample data |
| `npm run typecheck`, `npm run lint` | Code checks |

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/app` | One folder for each screen (Next.js). The shopkeeper's are in `src/app/counter` |
| `src/app/home`, `src/site` | The public website home page, at `/home/`. It has no phone frame or sign-in |
| `src/counter` | Shared pieces for the shopkeeper: number keys, QR scanner, saved bills, counter lock |
| `src/ui` | Shared pieces such as the ticket, buttons and lists |
| `src/domain` | The points rules: 7-day unlock, 180-day expiry, 5 points = ₹1, 100-point minimum, 20% bill limit |
| `src/api` | What the screens ask the server for. `mock.ts` answers today, the Python API takes over later |
| `src/store` | What belongs to the phone: language and sign-in (Redux) |
| `src/i18n` | All text. A missing Hindi line fails the type check |
| `src/demo` | The yellow demo bar. Delete it once the server is real |

Every balance is worked out from the list of past bills and discounts, so two screens can never show different numbers.

Nothing in the ledger is edited or deleted. Taking a line back adds a new line with a reason, and both stop counting.

## For the server

- A bill with a discount also earns points, on the amount paid. Taking the discount back takes those points back too.
- Bills are saved on the phone first and sent with an id made there, so the server must ignore an id it already has.
- Staff can unlock the counter without signal, so the phone needs a safe way to check PINs offline. The server must also limit wrong tries, because the pause on the lock screen ends when the app restarts.
- The counter lock only hides screens. The server must refuse staff anything except bills and discounts.
- The Android and iPhone apps need the camera permission for the QR scanner.
