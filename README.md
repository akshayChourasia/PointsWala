# PointsWala

A points wallet for local shops: customers earn points on each bill and redeem them for a discount at the same shop.

This repository holds the customer and the shopkeeper screens, in English and Hindi. It also holds the server they talk to. Without a server address, they run on sample data.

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
| `src/api` | What the screens ask the server for. The `http*.ts` files ask the real one, the mocks answer with sample data |
| `src/store` | What belongs to the phone: language and sign-in (Redux) |
| `src/i18n` | All text. A missing Hindi line fails the type check |
| `src/demo` | The yellow demo bar, for sample data only |

Every balance is worked out from the list of past bills and discounts, so two screens can never show different numbers.

Nothing in the ledger is edited or deleted. Taking a line back adds a new line with a reason, and both stop counting.

## With the server

The server is in `server/`: Python, FastAPI and Postgres. See [server/README.md](server/README.md) to start it. Then run the screens against it:

```
NEXT_PUBLIC_API_URL=http://localhost:8000 npm run dev
```

With an address set, the yellow bar is gone and sign-in needs a real code. Without one, the app runs on sample data as before. The address is built into the app, so changing it needs a new build.

The Android and iPhone apps need the camera permission for the QR scanner.
