import { RULES } from '@/domain/rules';

const cap = Math.round(RULES.billCap * 100);

/** The public website page. */
export const siteEn = {
  nav: { label: 'Page sections', how: 'How it works', shops: 'For shopkeepers', questions: 'Questions' },
  open: 'Open my points',
  openShop: 'Open my shop',

  hero: {
    title: 'Earn points at the shops on your street',
    sub: 'Just say your phone number when you pay. Your points add up at each shop, and that shop takes them off a later bill.',
    tap: 'Tap a shop to buy something there.',
    street: 'A street of example shops',
    buy: (shop: string, bill: string) => `${shop}: pay a ${bill} bill`,
    earned: (bill: string, n: string) => `${bill} bill: ${n} points earned`,
    toGo: (n: string, off: string) => `${n} more points for ${off} off here`,
    ready: (off: string) => `${off} off here, once the points unlock`,
    example: 'Example shops, to show how it works.',
  },
  signs: { sharma: 'Kirana', cafe: 'Cafe', nagar: 'Medical', newlook: 'Salon', gupta: 'Sweets' },

  how: {
    title: 'Three steps, and no card to carry',
    steps: [
      ['Pay and say your number', `Every ₹${RULES.rupeesPerPoint} you spend gives you 1 point at that shop.`],
      [`Wait ${RULES.cooldownDays} days`, `New points unlock after ${RULES.cooldownDays} days. They last for ${RULES.expiryDays} days from the day you earn them.`],
      ['Show your code', 'Pick how many points to use. The shopkeeper scans your code and takes the money off your bill.'],
    ],
  },

  sum: {
    title: 'What will you get back?',
    spend: 'You spend at one shop',
    points: (n: string) => `${n} points`,
    off: 'off a later bill there',
    full: (rs: string) => `You can use all of it on a bill of ${rs} or more, because a discount can be up to ${cap}% of the bill.`,
    short: (rs: string, off: string) => `Spend ${rs} more to reach your first ${off} off.`,
  },

  shop: {
    title: 'Shopkeepers: number, amount, done',
    sub: 'You need only the phone you already have. There is no machine to buy and no card to print.',
    screen: 'Add a bill',
    phone: 'Customer number',
    amount: 'Bill amount',
    erase: 'Delete last digit',
    give: (n: string) => `Give ${n} points`,
    facts: [
      ['Weak signal is fine', 'Bills are saved on your phone and sent when the signal is back.'],
      [`Never more than ${cap}% off`, 'The app works out the limit for each bill, so a discount cannot grow too big.'],
      ['Staff get their own PIN', 'They can add bills and give discounts. Your accounts stay closed to them.'],
      ['See what you owe', 'All the points your customers hold are shown as one amount in rupees.'],
    ],
  },

  join: {
    title: 'Want PointsWala at your shop?',
    sub: (name: string) => `Send a WhatsApp message or call ${name}.`,
    person: 'Akshay Chourasia',
    whatsapp: 'WhatsApp',
    call: 'Call',
    message: 'Hello, I want PointsWala at my shop.',
  },

  questions: {
    title: 'Questions people ask',
    list: [
      ['Can I use points from one shop at another?', 'No. Points are used at the shop that gave them. Your phone number works at every PointsWala shop, and you see all your points in one place.'],
      ['Do I have to install an app?', 'No. You can see your points in the browser on your phone. You sign in with your mobile number and a code sent by SMS.'],
      ['Why was my discount smaller than I asked for?', `A discount can be up to ${cap}% of the bill. If the bill is small, the points that were not used stay with you.`],
      ['What if my points are wrong?', 'Report it from the app. The shop sees your message and can correct it. Every correction is listed with a reason.'],
      ['What does a customer need to give the shop?', 'Only a mobile number, at the time of paying.'],
    ],
  },

  end: {
    title: 'What is your number worth?',
    customer: 'I buy from shops',
    customerSub: 'See your points at every shop in one place.',
    shop: 'I run a shop',
    shopSub: 'Add bills, give discounts and see who comes back.',
  },
  foot: 'Points for local shops and the people who buy from them.',
};
