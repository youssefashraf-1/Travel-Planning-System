/**
 * Fixed data for the final-evaluation Seed List
 * (SP1_Final_Evaluation_Student_Pack.xlsx). Synthetic only: no real people,
 * airlines or hotels. Amounts are in EGP minor units (piastres), so
 * 1,000 EGP is 100_000.
 */

export const EGP = (pounds: number) => Math.round(pounds * 100);

/** Every evaluation account uses this password unless EVAL_PASSWORD is set. */
export const DEFAULT_PASSWORD = 'Eval2026pass';
export const TEMPORARY_PASSWORD = 'Temp2026pass';

export type AccountKey =
  | 'A1'
  | 'U1'
  | 'U2'
  | 'U3'
  | 'U4'
  | 'U5'
  | 'U6'
  | 'U7'
  | 'M1'
  | 'M2'
  | 'M3'
  | 'M4'
  | 'M5'
  | 'M6'
  | `C${number}`;

export interface AccountSpec {
  key: AccountKey;
  name: string;
  email: string;
  role: 'admin' | 'traveler' | 'airline_moderator' | 'hotel_moderator';
  note: string;
}

export const ACCOUNTS: AccountSpec[] = [
  {
    key: 'A1',
    name: 'Evaluation Admin',
    email: 'eval.admin@example.com',
    role: 'admin',
    note: 'Seeded admin (no admin registration path).',
  },
  {
    key: 'U1',
    name: 'Mona Hassan',
    email: 'eval.u1@example.com',
    role: 'traveler',
    note: 'Main traveler. Owns I1-I5, P1, P2, FB1, FB2, FB6, HB1, HB2, HB6. Never cancel FB1 or HB2.',
  },
  {
    key: 'U2',
    name: 'Karim Adel',
    email: 'eval.u2@example.com',
    role: 'traveler',
    note: 'Second traveler. Owns P3, I3c, I7, FB3, FB5, FB7, HB3, HB4, HB5. Its sessions are aged by the re-apply script (S1).',
  },
  {
    key: 'U3',
    name: 'Sara Nabil',
    email: 'eval.u3@example.com',
    role: 'traveler',
    note: 'Suspended.',
  },
  {
    key: 'U4',
    name: 'Omar Fathy',
    email: 'eval.u4@example.com',
    role: 'traveler',
    note: 'Locked by 5 failed logins (re-apply right before the slot).',
  },
  {
    key: 'U5',
    name: 'Laila Mostafa',
    email: 'eval.u5@example.com',
    role: 'traveler',
    note: 'Disposable: no upcoming bookings; owns P15, public I6, a comment on P2 and a review in RV1.',
  },
  {
    key: 'U6',
    name: 'Hany Samir',
    email: 'eval.u6@example.com',
    role: 'traveler',
    note: 'For suspension: Confirmed FB4 and a published post (P14).',
  },
  {
    key: 'U7',
    name: 'Nour Ibrahim',
    email: 'eval.u7@example.com',
    role: 'traveler',
    note: 'For admin password reset.',
  },
  {
    key: 'M1',
    name: 'Youssef Kamal',
    email: 'eval.m1@example.com',
    role: 'airline_moderator',
    note: 'Airline moderator of AL1 only.',
  },
  {
    key: 'M2',
    name: 'Dina Farouk',
    email: 'eval.m2@example.com',
    role: 'airline_moderator',
    note: 'Airline moderator of AL2 only.',
  },
  {
    key: 'M3',
    name: 'Tarek Saleh',
    email: 'eval.m3@example.com',
    role: 'hotel_moderator',
    note: 'Hotel moderator of H1 only.',
  },
  {
    key: 'M4',
    name: 'Rania Youssef',
    email: 'eval.m4@example.com',
    role: 'hotel_moderator',
    note: 'Hotel moderator of H2 only.',
  },
  {
    key: 'M5',
    name: 'Ahmed Zaki',
    email: 'eval.m5@example.com',
    role: 'airline_moderator',
    note: 'Airline moderator of AL4 only (for suspension).',
  },
  {
    key: 'M6',
    name: 'Mariam Adly',
    email: 'eval.m6@example.com',
    role: 'hotel_moderator',
    note: 'Hotel moderator of H4 (optional in the Seed List).',
  },
  ...[
    'Ali Mansour',
    'Heba Ramadan',
    'Khaled Wahba',
    'Yasmin Sherif',
    'Mostafa Gamal',
    'Nada Lotfy',
    'Sherif Hamdy',
    'Reem Talaat',
    'Amr Fawzy',
    'Salma Raouf',
  ].map((name, i): AccountSpec => ({
    key: `C${i + 1}`,
    name,
    email: `eval.c${String(i + 1).padStart(2, '0')}@example.com`,
    role: 'traveler',
    note: 'Community traveler: review in RV1, post in P4-P13, likes, comments and reports.',
  })),
];

/** Not seeded: for the evaluator's live registration and moderator steps. */
export const UNUSED_EMAILS = {
  liveRegistration: 'eval.newuser@example.com',
  liveModerator: 'eval.newmod@example.com',
};

/** Providers created live by the evaluator (AL3 / H3). Reset removes them. */
export const LIVE_PROVIDERS = {
  airline: { name: 'Lotus Sky Airlines', code: 'EVL3' },
  hotel: {
    name: 'Garden Court Hotel',
    address: '8 Tahrir Street, Downtown',
    cityId: 'cairo',
  },
};

export const AIRLINES = {
  AL1: { name: 'Sunbird Airways', code: 'EVL1' },
  AL2: { name: 'Pharos Air', code: 'EVL2' },
  AL4: { name: 'Delta Nile Express', code: 'EVL4' },
} as const;

/** FLT-13/14: 7 days = 100%, 3 days = 50%, 1 day = 20%. */
export const AIRLINE_TIERS = [
  { daysBeforeDeparture: 7, refundPercentage: 100 },
  { daysBeforeDeparture: 3, refundPercentage: 50 },
  { daysBeforeDeparture: 1, refundPercentage: 20 },
];

export const HOTEL_TIERS = [
  { daysBeforeCheckIn: 7, refundPercentage: 100 },
  { daysBeforeCheckIn: 3, refundPercentage: 50 },
  { daysBeforeCheckIn: 1, refundPercentage: 20 },
];

export const HOTELS = {
  H1: {
    name: 'Sphinx Gate Hotel',
    address: '21 Al Haram Street, Giza Plateau Road',
    cityId: 'cairo',
    countryCode: 'EG',
    timeZone: 'Africa/Cairo',
    description:
      'A quiet courtyard hotel with Nile-view rooms and a rooftop terrace.',
    starClass: 4,
    amenities: ['Wi-Fi', 'Pool', 'Breakfast', 'Airport shuttle'],
  },
  H2: {
    name: 'Zamalek Garden Inn',
    address: '5 Brazil Street, Zamalek',
    cityId: 'cairo',
    countryCode: 'EG',
    timeZone: 'Africa/Cairo',
    description: 'A small guesthouse on Zamalek island. No reviews yet.',
    starClass: 3,
    amenities: ['Wi-Fi', 'Breakfast'],
  },
  H4: {
    name: 'Karnak Riverside Lodge',
    address: 'Corniche El Nil, East Bank',
    description: 'Riverside lodge a short walk from the temples.',
    starClass: 3,
    amenities: ['Wi-Fi', 'Pool'],
  },
} as const;

/** H1 rooms R1-R8 (labels 101-108), occupancy 2. */
export const H1_ROOMS = [
  { key: 'R1', label: '101', price: EGP(1000) },
  { key: 'R2', label: '102', price: EGP(1500) },
  { key: 'R3', label: '103', price: EGP(1200) },
  { key: 'R4', label: '104', price: EGP(1100) },
  { key: 'R5', label: '105', price: EGP(1000) },
  { key: 'R6', label: '106', price: EGP(2000) },
  { key: 'R7', label: '107', price: EGP(2000) },
  { key: 'R8', label: '108', price: EGP(900) },
] as const;

/** Luxor is not in the official reference sheet; see the README. */
export const LUXOR = {
  city: { _id: 'luxor', name: 'Luxor', countryCode: 'EG' },
  airport: {
    iataCode: 'LXR',
    name: 'Luxor International Airport',
    cityId: 'luxor',
    countryCode: 'EG',
    timeZone: 'Africa/Cairo',
  },
};
