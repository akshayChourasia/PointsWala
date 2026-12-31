# PointsWala

A points wallet for local shops: customers earn points on each bill and redeem them for a discount at the same shop.

This repository holds the customer screens, in English and Hindi. They run on sample data for now.

## Run it

```
npm install
npm run dev
```

Sign in with any 10-digit mobile number and any 4-digit code. The yellow bar at the top opens the demo options, where you can act as the shopkeeper or try a new customer.

| Command | What it does |
| --- | --- |
| `npm run build` | Builds the app as plain files in `out/`, ready for Capacitor to bundle |
| `npm run preview:build` | Packs the same screens into one HTML file for sharing |
| `npm test` | Checks the points rules and the sample data |
| `npm run typecheck`, `npm run lint` | Code checks |

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/app` | One folder for each screen (Next.js) |
| `src/ui` | Shared pieces such as the ticket, buttons and lists |
| `src/domain` | The points rules: 7-day unlock, 180-day expiry, 5 points = ₹1, 100-point minimum, 20% bill limit |
| `src/api` | What the screens ask the server for. `mock.ts` answers today, the Python API takes over later |
| `src/store` | What belongs to the phone: language and sign-in (Redux) |
| `src/i18n` | All text. A missing Hindi line fails the type check |
| `src/demo` | The yellow demo bar. Delete it once the shopkeeper's side is real |

Every balance is worked out from the list of past bills and discounts, so two screens can never show different numbers.
