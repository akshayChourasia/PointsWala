/** Where the server is. Without an address, the app runs on sample data. */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '';
export const LIVE = API_URL !== '';
