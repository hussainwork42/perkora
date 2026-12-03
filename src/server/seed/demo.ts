/**
 * Demonstration environment. Everything created here is fictional and flagged
 * is_demo, so it can be reset without touching real cafés or customers.
 *
 * History is produced by running the real loyalty engine over ~4 months of
 * simulated visits, so balances, rewards and charts all come from genuine
 * transaction records.
 */
import crypto from 'node:crypto';
import { db, many, maybeOne, one, tx } from '../db';
import type { Queryable } from '../db';
import { config } from '../config';
import { createUser } from '../domain/accounts';
import { awardPurchase, distributeCampaignVouchers, joinBusiness, redeemPoints, redeemVoucher } from '../domain/loyalty';
import { addDays, localDate, localParts } from '../../shared/time';
import { seedPlans } from './seed';
import { addMenuItems, type MenuDraft } from '../domain/menu';

const m = (section: string, name: string, price: number, description: string | null = null): MenuDraft => ({ section, name, description, priceMinor: Math.round(price * 100) });

/** Fictional menus for the demo cafés (prices are examples). */
const DEMO_MENU = {
  en: {
    cafe: [
      m('Coffee', 'Espresso', 2.5),
      m('Coffee', 'Flat white', 3.5, 'Double shot with silky milk'),
      m('Coffee', 'Cappuccino', 3.5),
      m('Coffee', 'Iced latte', 4),
      m('Coffee', 'Turkish coffee', 2.8, 'Served with a piece of lokum'),
      m('From the oven', 'Butter croissant', 2.8),
      m('From the oven', 'Lemon cheesecake', 4.5),
      m('From the oven', 'Simit', 1.5),
    ],
    bakery: [m('Bread', 'Sourdough loaf', 180), m('Bread', 'Village bread', 90), m('Pastries', 'Poğaça', 40), m('Pastries', 'Cinnamon roll', 85)],
  },
  tr: {
    cafe: [
      m('Kahveler', 'Espresso', 2.5),
      m('Kahveler', 'Flat white', 3.5, 'Duble shot, ipeksi süt'),
      m('Kahveler', 'Cappuccino', 3.5),
      m('Kahveler', 'Buzlu latte', 4),
      m('Kahveler', 'Türk kahvesi', 2.8, 'Lokumla servis edilir'),
      m('Fırından', 'Tereyağlı kruvasan', 2.8),
      m('Fırından', 'Limonlu cheesecake', 4.5),
      m('Fırından', 'Simit', 1.5),
    ],
    bakery: [m('Ekmekler', 'Ekşi mayalı ekmek', 180), m('Ekmekler', 'Köy ekmeği', 90), m('Hamur işleri', 'Poğaça', 40), m('Hamur işleri', 'Tarçınlı çörek', 85)],
  },
};

export const DEMO_SLUG = 'perkora-demo-cafe';
const TZ = 'Asia/Famagusta';

/* deterministic PRNG so the demo looks the same after every reset */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Convert a local wall-clock time in TZ to a UTC instant. */
function zoned(dateStr: string, hour: number, minute: number, tz = TZ): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  let guess = Date.UTC(y, m - 1, d, hour, minute) - 2 * 3600 * 1000;
  for (let i = 0; i < 3; i++) {
    const lp = localParts(new Date(guess), tz);
    const diffMin = (lp.hour * 60 + lp.minute - (hour * 60 + minute)) + (lp.date === dateStr ? 0 : lp.date > dateStr ? 1440 : -1440);
    if (diffMin === 0) break;
    guess -= diffMin * 60000;
  }
  return new Date(guess);
}

const POOLS: [string[], string[]][] = [
  [
    ['Deniz', 'Elif', 'Kerem', 'Zeynep', 'Mert', 'Ayşe', 'Can', 'Ece', 'Emir', 'Selin', 'Hakan', 'Buse', 'Ozan', 'Derya', 'Tolga', 'İpek', 'Kemal', 'Nur', 'Baran', 'Ceren', 'Arda', 'Melis', 'Yusuf', 'Irem', 'Efe', 'Defne'],
    ['Arslan', 'Yılmaz', 'Kaya', 'Demir', 'Şahin', 'Çelik', 'Aydın', 'Öztürk', 'Kılıç', 'Doğan', 'Özkan', 'Erdem', 'Koç', 'Aksoy', 'Tekin', 'Uçar', 'Polat', 'Ateş'],
  ],
  [
    ['Sofia', 'Andreas', 'Eleni', 'Nikos', 'Maria', 'Christos', 'Katerina', 'Yiannis'],
    ['Georgiou', 'Christou', 'Ioannou', 'Papadopoulos', 'Charalambous', 'Nicolaou'],
  ],
  [
    ['Hannah', 'Oliver', 'Grace', 'James', 'Emily', 'Daniel', 'Chloe', 'Liam', 'Amelia', 'Noah', 'Lara'],
    ['Wright', 'Collins', 'Hughes', 'Bennett', 'Turner', 'Price', 'Ward', 'Ellis'],
  ],
];
interface Persona {
  name: string;
  email?: string;
  pattern: 'regular' | 'weekly' | 'occasional' | 'lapsed' | 'new' | 'joined_only';
  joinedDaysAgo: number;
  points: boolean;
  marketing: boolean;
  birthday?: [number, number];
  referrer?: string;
  fixed?: 'maya' | 'andreas' | 'hannah' | 'leyla' | 'deniz';
  /** fixed morning visits (days ago) used for personas that must end in a known state */
  schedule?: number[];
}

const DEMO_TEXT = {
  en: {
    specialTitle: 'Pistachio latte',
    specialDetails: 'Made with Antep pistachios. Ask for it at the counter.',
    cDouble: 'Double Stamp Days',
    cDoubleD: 'Two stamps for every coffee on these two days.',
    cafeName: 'Perkora Demo Café',
    address: 'Harbour Road (fictional address)',
    cafeDesc: 'A contemporary independent café serving specialty coffee and everyday favourites.',
    staffInstr: 'Demo: one stamp per coffee drink (up to 2 per order). Ask for the receipt number on orders over €20.',
    stampsName: 'Coffee Club',
    stampsElig: 'Any handcrafted coffee drink',
    stampsTerms: 'Demonstration settings. One stamp per coffee drink, up to two per order. Rewards have no cash value.',
    pointsName: 'Coffee Points',
    pointsElig: 'Food and retail purchases',
    pointsTerms: 'Demonstration settings. 1 point per €1 on food and retail.',
    rCoffee: 'Free Regular Coffee',
    rCoffeeD: 'Any regular-size hot or iced coffee',
    rUpgrade: 'Free Coffee Upgrade',
    rUpgradeD: 'Upgrade any drink to large, or add an extra shot',
    rDemoTerms: 'Demonstration reward.',
    rPastryPts: 'Pastry of Your Choice',
    rPastryD: 'Any pastry from the counter',
    rPastry: 'Free Pastry',
    rCake: 'Birthday Cake Slice',
    rCakeD: 'A slice of today’s cake',
    rIced: 'Half-price Iced Latte',
    rIcedD: '50% off any iced latte',
    cWelcome: 'Welcome stamp',
    cWelcomeD: 'Join the Coffee Club and your first stamp is on us.',
    cWelcomeR: 'Added automatically when you join.',
    cAfternoon: 'Afternoon Coffee Offer',
    cAfternoonD: 'Double stamps on weekday afternoons (demonstration setting).',
    cAfternoonR: 'Show your card for any coffee between 14:00 and 17:00, Monday to Friday.',
    cFriend: 'Bring a Friend',
    cFriendD: 'Invite a friend. After their first visit you get 2 stamps and they get a free pastry.',
    cBirthday: 'Birthday treat',
    cBirthdayD: 'A slice of cake on us around your birthday.',
    cBirthdayR: 'Appears in your card in your birthday week.',
    cSummer: 'Summer Iced Latte Week',
    cSummerD: 'Draft for next summer: half-price iced lattes for members.',
    chName: 'Three-day week',
    chDesc: 'Visit on three different days in a week and get 2 bonus stamps.',
    cWinBack: 'We miss you',
    cWinBackD: 'Haven’t seen you in a while — here’s a free pastry with your next coffee.',
    showCard: 'Show your card at the counter.',
    bakeryName: 'Lemon Tree Bakery',
    bakeryDesc: 'A fictional neighbourhood bakery used to show multi-café wallets.',
    breadCard: 'Bread Card',
    breadElig: 'Any loaf of bread',
    sourdough: 'Free Sourdough Loaf',
  },
  tr: {
    specialTitle: 'Fıstıklı latte',
    specialDetails: 'Antep fıstığıyla. Kasada sorun.',
    cDouble: 'Çift Damga Günleri',
    cDoubleD: 'Bu iki gün her kahveye iki damga.',
    cafeName: 'Perkora Demo Kafe',
    address: 'Liman Yolu (hayali adres)',
    cafeDesc: 'Nitelikli kahve ve her gün sevilen lezzetler sunan modern, bağımsız bir kafe.',
    staffInstr: 'Demo: her kahve için bir damga (sipariş başına en fazla 2). 20 € üzeri siparişlerde fiş numarasını isteyin.',
    stampsName: 'Kahve Kulübü',
    stampsElig: 'El yapımı her kahve',
    stampsTerms: 'Demo ayarları. Her kahve için bir damga, sipariş başına en fazla iki. Ödüllerin nakit değeri yoktur.',
    pointsName: 'Kahve Puanları',
    pointsElig: 'Yiyecek ve ürün alışverişleri',
    pointsTerms: 'Demo ayarları. Yiyecek ve ürünlerde her 1 € için 1 puan.',
    rCoffee: 'Ücretsiz Kahve',
    rCoffeeD: 'Normal boy sıcak ya da soğuk her kahve',
    rUpgrade: 'Ücretsiz Boy Yükseltme',
    rUpgradeD: 'Herhangi bir içeceği büyük boya yükseltin ya da ekstra shot ekleyin',
    rDemoTerms: 'Demo ödülü.',
    rPastryPts: 'Dilediğiniz Hamur İşi',
    rPastryD: 'Tezgâhtan dilediğiniz bir hamur işi',
    rPastry: 'Ücretsiz Hamur İşi',
    rCake: 'Doğum Günü Pastası',
    rCakeD: 'Günün pastasından bir dilim',
    rIced: 'Yarı Fiyatına Buzlu Latte',
    rIcedD: 'Tüm buzlu lattelerde %50 indirim',
    cWelcome: 'Hoş geldin damgası',
    cWelcomeD: 'Kahve Kulübü’ne katılın, ilk damga bizden.',
    cWelcomeR: 'Katıldığınızda otomatik olarak eklenir.',
    cAfternoon: 'Öğleden Sonra Kahve Fırsatı',
    cAfternoonD: 'Hafta içi öğleden sonraları çift damga (demo ayarı).',
    cAfternoonR: 'Pazartesi–cuma 14:00–17:00 arası her kahvede kartınızı gösterin.',
    cFriend: 'Arkadaşını Getir',
    cFriendD: 'Bir arkadaşınızı davet edin. İlk ziyaretinden sonra size 2 damga, ona ücretsiz bir hamur işi.',
    cBirthday: 'Doğum günü ikramı',
    cBirthdayD: 'Doğum gününüzde bir dilim pasta bizden.',
    cBirthdayR: 'Doğum gününüzün olduğu hafta kartınızda görünür.',
    cSummer: 'Yaz Buzlu Latte Haftası',
    cSummerD: 'Gelecek yaz için taslak: üyelere yarı fiyatına buzlu latte.',
    chName: 'Haftada üç gün',
    chDesc: 'Bir hafta içinde üç farklı gün gelin, 2 bonus damga kazanın.',
    cWinBack: 'Sizi özledik',
    cWinBackD: 'Bir süredir görüşemedik — bir sonraki kahvenizin yanında hamur işi bizden.',
    showCard: 'Kartınızı tezgâhta gösterin.',
    bakeryName: 'Limon Ağacı Fırını',
    bakeryDesc: 'Birden çok kafenin kartlarını göstermek için kullanılan hayali bir mahalle fırını.',
    breadCard: 'Ekmek Kartı',
    breadElig: 'Her somun ekmek',
    sourdough: 'Ücretsiz Ekşi Mayalı Ekmek',
  },
} as const;

export type DemoLang = keyof typeof DEMO_TEXT;
/** Escapes a value for a SQL string literal (demo text only, never user input). */
const sql = (v: string) => v.replace(/'/g, "''");

export async function seedDemo(lang: DemoLang = 'en') {
  const T = DEMO_TEXT[lang];
  if (!config().DEMO_MODE) {
    console.log('DEMO_MODE=false — skipping demo data');
    return;
  }
  await seedPlans();
  const existing = await maybeOne(db, 'select 1 from businesses where slug = $1', [DEMO_SLUG]);
  if (existing) {
    console.log('demo café already exists (use demo-reset to rebuild it)');
    return;
  }
  const t0 = Date.now();
  const password = config().DEMO_PASSWORD ?? 'perkora-demo-2026';
  const now = new Date();
  const today = localDate(now, TZ);
  const rand = mulberry32(20261027);
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];

  /* ---------------- accounts */
  const userId = async (name: string, email: string) => {
    const ex = await maybeOne<{ id: string }>(db, 'select id from users where lower(email) = $1', [email]);
    if (ex) {
      await db.query('update users set locale = $2 where id = $1 and is_demo', [ex.id, lang]);
      return ex.id;
    }
    return (await tx((q) => createUser(q, { name, email, password, locale: lang, isDemo: true }))).id;
  };
  const ownerId = await userId('Aylin Kaya', 'owner@demo.perkora.app');
  const staffId = await userId('Emre Yıldız', 'staff@demo.perkora.app');
  const bakeryOwnerId = await userId('Sophie Ward', 'bakery@demo.perkora.app');
  const mayaUserId = await userId('Maya Collins', 'maya.collins@example.com');

  /* ---------------- café */
  const biz = await one<{ id: string }>(
    db,
    `insert into businesses (name, slug, owner_user_id, owner_name, business_email, city, address, description, primary_colour, secondary_colour, timezone, default_currency,
        status, onboarding_step, is_demo, activated_at, settings, created_at)
     values ('${sql(T.cafeName)}', $1, $2, 'Aylin Kaya', 'hello@demo.perkora.app', 'Girne', '${sql(T.address)}',
        '${sql(T.cafeDesc)}', '#3B2925', '#B86F52', $3, 'EUR',
        'active', 6, true, $4, $5, $4) returning id`,
    [
      DEMO_SLUG,
      ownerId,
      TZ,
      new Date(now.getTime() - 130 * 86400000),
      {
        inactivityDays: 21,
        staffInstructions: T.staffInstr,
        special: { title: T.specialTitle, details: T.specialDetails, from: today, until: addDays(today, 13) },
      },
    ],
  );
  const B = biz.id;
  await db.query(`insert into business_members (business_id, user_id, role) values ($1, $2, 'owner')`, [B, ownerId]);
  await db.query(`insert into business_members (business_id, user_id, role, permissions, invited_by) values ($1, $2, 'staff', $3, $4)`, [B, staffId, { view_customers: true }, ownerId]);
  await db.query(`insert into subscriptions (business_id, plan_id, status, payment_status, provider, notes) values ($1, 'premium', 'demo', 'not_configured', 'manual', 'Demonstration account')`, [B]);

  /* ---------------- programmes & rewards */
  const start = addDays(today, -130);
  const stamps = await one<{ id: string }>(
    db,
    `insert into loyalty_programmes (business_id, name, programme_type, config, terms, created_at) values ($1, '${sql(T.stampsName)}', 'stamps', $2, $3, $4) returning id`,
    [
      B,
      { stampsRequired: 9, eligiblePurchase: T.stampsElig, maxStampsPerTransaction: 2, allowWithOtherPromotions: false },
      T.stampsTerms,
      new Date(now.getTime() - 130 * 86400000),
    ],
  );
  const points = await one<{ id: string }>(
    db,
    `insert into loyalty_programmes (business_id, name, programme_type, config, terms, created_at) values ($1, '${sql(T.pointsName)}', 'points', $2, $3, $4) returning id`,
    [
      B,
      { earnMode: 'per_currency_unit', pointsPerUnit: 1, pointsPerPurchase: 10, minSpendMinor: 0, maxPointsPerTransaction: 300, eligiblePurchase: T.pointsElig, allowWithOtherPromotions: true },
      T.pointsTerms,
      new Date(now.getTime() - 130 * 86400000),
    ],
  );
  const reward = async (cols: Record<string, unknown>) => {
    const keys = Object.keys(cols);
    const r = await one<{ id: string }>(db, `insert into rewards (business_id, ${keys.join(', ')}) values ($1, ${keys.map((_, i) => `$${i + 2}`).join(', ')}) returning id`, [B, ...Object.values(cols)]);
    return r.id;
  };
  await reward({ programme_id: stamps.id, name: T.rCoffee, description: T.rCoffeeD, reward_type: 'free_item', icon: 'coffee', stamps_cost: 9, is_card_reward: true, validity_days: 30 });
  const upgradeId = await reward({ programme_id: points.id, name: T.rUpgrade, description: T.rUpgradeD, reward_type: 'free_upgrade', icon: 'cup', points_cost: 30, terms: T.rDemoTerms });
  const pastryPtsId = await reward({ programme_id: points.id, name: T.rPastryPts, description: T.rPastryD, reward_type: 'free_item', icon: 'croissant', points_cost: 45 });
  const freePastryId = await reward({ name: T.rPastry, description: T.rPastryD, reward_type: 'free_item', icon: 'croissant', validity_days: 14 });
  const cakeId = await reward({ name: T.rCake, description: T.rCakeD, reward_type: 'free_item', icon: 'cake', validity_days: 14 });
  await reward({ name: T.rIced, description: T.rIcedD, reward_type: 'discount', icon: 'percent', validity_days: 7, status: 'inactive' });
  await tx((q) => addMenuItems(q, B, DEMO_MENU[lang].cafe));

  /* ---------------- campaigns & challenge (exist before history so bonuses apply) */
  const camp = async (cols: Record<string, unknown>) => {
    cols = { created_at: cols.published_at ?? new Date(now.getTime() - 2 * 86400000), ...cols };
    const keys = Object.keys(cols);
    return (await one<{ id: string }>(db, `insert into campaigns (business_id, ${keys.join(', ')}) values ($1, ${keys.map((_, i) => `$${i + 2}`).join(', ')}) returning id`, [B, ...Object.values(cols)])).id;
  };
  await camp({
    name: T.cWelcome,
    description: T.cWelcomeD,
    campaign_type: 'welcome',
    status: 'published',
    start_date: start,
    benefit: { kind: 'bonus', programmeId: stamps.id, mode: 'flat', amount: 1 },
    redemption_instructions: T.cWelcomeR,
    is_public: true,
    published_at: new Date(now.getTime() - 130 * 86400000),
  });
  await camp({
    name: T.cAfternoon,
    description: T.cAfternoonD,
    campaign_type: 'weekday',
    status: 'published',
    start_date: addDays(today, -45),
    end_date: addDays(today, 30),
    benefit: { kind: 'bonus', programmeId: stamps.id, mode: 'multiplier', amount: 2 },
    eligibility: { weekdays: [1, 2, 3, 4, 5], startTime: '14:00', endTime: '17:00' },
    redemption_instructions: T.cAfternoonR,
    is_public: true,
    published_at: new Date(now.getTime() - 45 * 86400000),
  });
  const referralId = await camp({
    name: T.cFriend,
    description: T.cFriendD,
    campaign_type: 'referral',
    status: 'published',
    start_date: addDays(today, -90),
    config: { referrerGrant: { kind: 'bonus', programmeId: stamps.id, amount: 2 }, referredGrant: { kind: 'voucher', rewardId: freePastryId }, maxPerReferrer: 5 },
    is_public: false,
    published_at: new Date(now.getTime() - 90 * 86400000),
  });
  await camp({
    name: T.cBirthday,
    description: T.cBirthdayD,
    campaign_type: 'birthday',
    status: 'published',
    start_date: start,
    benefit: { kind: 'voucher', rewardId: cakeId },
    config: { windowDays: 7 },
    redemption_instructions: T.cBirthdayR,
    is_public: true,
    published_at: new Date(now.getTime() - 130 * 86400000),
  });
  await camp({
    name: T.cDouble,
    description: T.cDoubleD,
    campaign_type: 'limited_time',
    status: 'published',
    start_date: addDays(today, 5),
    end_date: addDays(today, 6),
    benefit: { kind: 'bonus', programmeId: stamps.id, mode: 'multiplier', amount: 2 },
    is_public: true,
    published_at: new Date(now.getTime() - 86400000),
  });
  await camp({
    name: T.cSummer,
    description: T.cSummerD,
    campaign_type: 'limited_time',
    status: 'draft',
    start_date: addDays(today, 200),
    end_date: addDays(today, 207),
    benefit: { kind: 'none' },
  });
  await db.query(
    `insert into challenges (business_id, name, description, rule_type, required_count, period, start_date, end_date, reward_kind, bonus_programme_id, bonus_amount, max_completions_per_customer, status)
     values ($1, '${sql(T.chName)}', '${sql(T.chDesc)}', 'distinct_days', 3, 'week', $2, $3, 'bonus', $4, 2, 12, 'active')`,
    [B, addDays(today, -60), addDays(today, 60), stamps.id],
  );

  /* ---------------- personas */
  const personas: Persona[] = [
    // 1 welcome stamp + 15 single-stamp morning visits = 16 stamps: one full card (redeemed) and 7 of 9
    { name: 'Maya Collins', email: 'maya.collins@example.com', pattern: 'weekly', joinedDaysAgo: 66, points: true, marketing: true, fixed: 'maya', schedule: [64, 60, 56, 52, 48, 44, 40, 36, 32, 28, 24, 20, 14, 8, 2] },
    { name: 'Deniz Arslan', email: 'deniz.arslan@example.com', pattern: 'regular', joinedDaysAgo: 125, points: true, marketing: true, birthday: [11, 2], fixed: 'deniz' },
    // 1 welcome stamp + 10 visits = 11: one unused reward (unlocked ~13 days ago) and 2 stamps
    { name: 'Andreas Georgiou', email: 'andreas.georgiou@example.com', pattern: 'weekly', joinedDaysAgo: 62, points: false, marketing: false, fixed: 'andreas', schedule: [61, 55, 49, 43, 37, 31, 25, 13, 7, 1] },
    { name: 'Hannah Wright', email: 'hannah.wright@example.com', pattern: 'lapsed', joinedDaysAgo: 110, points: true, marketing: true, fixed: 'hannah' },
    { name: 'Leyla Özkan', email: 'leyla.ozkan@example.com', pattern: 'new', joinedDaysAgo: 2, points: false, marketing: false, fixed: 'leyla' },
  ];
  const used = new Set(personas.map((p) => p.name));
  const patterns: Persona['pattern'][] = ['regular', 'regular', 'weekly', 'weekly', 'weekly', 'occasional', 'occasional', 'occasional', 'lapsed', 'lapsed', 'new', 'joined_only'];
  while (personas.length < 72) {
    const pool = POOLS[rand() < 0.55 ? 0 : rand() < 0.5 ? 1 : 2];
    const name = `${pick(pool[0])} ${pick(pool[1])}`;
    if (used.has(name)) continue;
    used.add(name);
    const pattern = pick(patterns);
    const joinedDaysAgo = pattern === 'new' || pattern === 'joined_only' ? 1 + Math.floor(rand() * 14) : 20 + Math.floor(rand() * 105);
    const slug = name
      .toLowerCase()
      .replace(/ş/g, 's')
      .replace(/ı/g, 'i')
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
      .replace(/i̇/g, 'i')
      .replace(/[^a-z]+/g, '.');
    personas.push({
      name,
      email: rand() < 0.85 ? `${slug}${personas.length}@example.com` : undefined,
      pattern,
      joinedDaysAgo,
      points: rand() < 0.45,
      marketing: rand() < 0.55,
      birthday: rand() < 0.3 ? [1 + Math.floor(rand() * 12), 1 + Math.floor(rand() * 28)] : undefined,
      referrer: rand() < 0.12 ? 'Deniz Arslan' : undefined,
    });
  }

  /* ---------------- build the event timeline */
  type Ev = { at: Date; kind: 'join' | 'visit'; p: Persona; qty?: number; amount?: number; redeem?: boolean };
  const events: Ev[] = [];
  for (const p of personas) {
    const joinDate = addDays(today, -p.joinedDaysAgo);
    const joinAt = zoned(joinDate, 8 + Math.floor(rand() * 9), Math.floor(rand() * 60));
    events.push({ at: joinAt, kind: 'join', p });
    let lastVisitDaysAgo = 0;
    let gapMean = 3;
    switch (p.pattern) {
      case 'regular':
        gapMean = 3.2;
        break;
      case 'weekly':
        gapMean = 6;
        break;
      case 'occasional':
        gapMean = 12;
        break;
      case 'lapsed':
        gapMean = 5;
        lastVisitDaysAgo = 25 + Math.floor(rand() * 30);
        break;
      case 'new':
        gapMean = 3;
        break;
      case 'joined_only':
        continue;
    }
    if (p.fixed === 'hannah') lastVisitDaysAgo = 38;
    if (p.schedule) {
      for (const daysAgo of p.schedule) {
        events.push({ at: zoned(addDays(today, -daysAgo), 9, 15), kind: 'visit', p, qty: 1, amount: p.points ? 420 + daysAgo * 7 : undefined, redeem: true });
      }
      continue;
    }
    let d = p.joinedDaysAgo;
    let first = true;
    while (d >= lastVisitDaysAgo) {
      const date = addDays(today, -d);
      const afternoon = rand() < 0.35;
      const hour = afternoon ? 14 + Math.floor(rand() * 3) : 8 + Math.floor(rand() * 5);
      let at = zoned(date, hour, Math.floor(rand() * 60));
      if (first && at.getTime() <= joinAt.getTime()) at = new Date(joinAt.getTime() + 5 * 60000);
      if (at.getTime() < now.getTime() - 60 * 60000) {
        events.push({ at, kind: 'visit', p, qty: rand() < 0.2 ? 2 : 1, amount: p.points && rand() < 0.6 ? 350 + Math.floor(rand() * 1400) : undefined, redeem: true });
      }
      first = false;
      d -= Math.max(1, Math.round(gapMean * (0.5 + rand())));
    }
  }
  events.sort((a, b) => a.at.getTime() - b.at.getTime());

  /* ---------------- replay through the engine */
  const memberships = new Map<string, string>();
  const customerIds = new Map<string, string>();
  for (const ev of events) {
    const p = ev.p;
    if (ev.kind === 'join') {
      const customerId = await tx(async (q) => {
        const c = await one<{ id: string }>(
          q,
          `insert into customers (name, email, birthday_month, birthday_day, is_demo, user_id, created_at) values ($1, $2, $3, $4, true, $5, $6) returning id`,
          [p.name, p.email ?? null, p.birthday?.[0] ?? null, p.birthday?.[1] ?? null, p.fixed === 'maya' ? mayaUserId : null, ev.at],
        );
        return c.id;
      });
      customerIds.set(p.name, customerId);
      const refCode = p.referrer && memberships.has(p.referrer) ? (await one<{ referral_code: string }>(db, 'select referral_code from loyalty_memberships where id = $1', [memberships.get(p.referrer)])).referral_code : null;
      const j = await tx((q) => joinBusiness(q, { businessId: B, customerId, source: refCode ? 'referral' : 'demo', marketingConsent: p.marketing, referralCode: refCode, now: ev.at }));
      memberships.set(p.name, j.membershipId);
      continue;
    }
    const m = memberships.get(p.name);
    if (!m) continue;
    const staff = rand() < 0.7 ? staffId : ownerId;
    // Use a held reward on roughly half of the visits after it was unlocked
    if (ev.redeem && p.fixed !== 'andreas' && (p.fixed === 'maya' || rand() < 0.5)) {
      const v = await maybeOne<{ id: string }>(
        db,
        `select id from customer_rewards where membership_id = $1 and status = 'available' and (expires_at is null or expires_at > $2) and issued_at < $2 order by issued_at limit 1`,
        [m, ev.at],
      );
      if (v) await tx((q) => redeemVoucher(q, { businessId: B, customerRewardId: v.id, actorUserId: staff, idempotencyKey: crypto.randomUUID(), now: new Date(ev.at.getTime() - 60000), source: 'seed' }));
    }
    await tx((q) =>
      awardPurchase(q, { businessId: B, membershipId: m, programmeId: stamps.id, actorUserId: staff, idempotencyKey: crypto.randomUUID(), quantity: ev.qty, source: 'seed', confirmSeparatePurchase: true, now: ev.at }),
    );
    if (ev.amount) {
      await tx((q) =>
        awardPurchase(q, {
          businessId: B,
          membershipId: m,
          programmeId: points.id,
          actorUserId: staff,
          idempotencyKey: crypto.randomUUID(),
          amountMinor: ev.amount,
          currency: 'EUR',
          source: 'seed',
          confirmSeparatePurchase: true,
          now: new Date(ev.at.getTime() + 20000),
        }),
      );
      const bal = await one<{ balance: number }>(db, 'select balance from membership_balances where membership_id = $1 and programme_id = $2', [m, points.id]);
      if (bal.balance >= 45 && rand() < 0.35 && p.fixed !== 'maya') {
        await tx((q) =>
          redeemPoints(q, { businessId: B, membershipId: m, rewardId: rand() < 0.6 ? upgradeId : pastryPtsId, actorUserId: staff, idempotencyKey: crypto.randomUUID(), now: new Date(ev.at.getTime() + 40000), source: 'seed' }),
        );
      }
    }
  }

  /* ---------------- win-back vouchers for members who drifted away */
  const winBackId = await camp({
    name: T.cWinBack,
    description: T.cWinBackD,
    campaign_type: 'win_back',
    status: 'published',
    start_date: addDays(today, -3),
    end_date: addDays(today, 25),
    target_segment: 'inactive',
    benefit: { kind: 'voucher', rewardId: freePastryId },
    usage_limit_per_customer: 1,
    redemption_instructions: T.showCard,
    is_public: false,
    published_at: new Date(now.getTime() - 3 * 86400000),
  });
  await tx((q) => distributeCampaignVouchers(q, { businessId: B, campaignId: winBackId, actorUserId: ownerId, now: new Date(now.getTime() - 3 * 86400000 + 3600000) }));

  // A few recorded offer views so campaign reporting has real events
  for (const name of ['Deniz Arslan', 'Maya Collins', 'Hannah Wright']) {
    const m = memberships.get(name);
    if (m) await db.query(`insert into campaign_events (business_id, campaign_id, membership_id, event_type, dedupe_key) values ($1, $2, $3, 'viewed', $4) on conflict do nothing`, [B, winBackId, m, today]);
  }

  /* ---------------- second demo café (shows separate balances per café) */
  const bakery = await one<{ id: string }>(
    db,
    `insert into businesses (name, slug, owner_user_id, owner_name, city, description, primary_colour, secondary_colour, timezone, default_currency, status, onboarding_step, is_demo, activated_at)
     values ('${sql(T.bakeryName)}', 'lemon-tree-bakery-demo', $1, 'Sophie Ward', 'Lefkoşa', '${sql(T.bakeryDesc)}', '#5C6851', '#C18A35', $2, 'TRY', 'active', 6, true, now() - interval '60 days')
     returning id`,
    [bakeryOwnerId, TZ],
  );
  await db.query(`insert into business_members (business_id, user_id, role) values ($1, $2, 'owner')`, [bakery.id, bakeryOwnerId]);
  await db.query(`insert into subscriptions (business_id, plan_id, status, payment_status, notes) values ($1, 'basic', 'demo', 'not_configured', 'Demonstration account')`, [bakery.id]);
  const bStamps = await one<{ id: string }>(
    db,
    `insert into loyalty_programmes (business_id, name, programme_type, config) values ($1, '${sql(T.breadCard)}', 'stamps', $2) returning id`,
    [bakery.id, { stampsRequired: 6, eligiblePurchase: T.breadElig, maxStampsPerTransaction: 1, allowWithOtherPromotions: false }],
  );
  await db.query(`insert into rewards (business_id, programme_id, name, reward_type, icon, stamps_cost, is_card_reward, validity_days) values ($1, $2, '${sql(T.sourdough)}', 'free_item', 'gift', 6, true, 21)`, [bakery.id, bStamps.id]);
  await tx((q) => addMenuItems(q, bakery.id, DEMO_MENU[lang].bakery));
  const mayaCustomer = customerIds.get('Maya Collins')!;
  const bm = await tx((q) => joinBusiness(q, { businessId: bakery.id, customerId: mayaCustomer, source: 'demo', marketingConsent: false, now: new Date(now.getTime() - 20 * 86400000) }));
  for (const daysAgo of [18, 11, 4]) {
    await tx((q) =>
      awardPurchase(q, { businessId: bakery.id, membershipId: bm.membershipId, programmeId: bStamps.id, actorUserId: bakeryOwnerId, idempotencyKey: crypto.randomUUID(), source: 'seed', confirmSeparatePurchase: true, now: new Date(now.getTime() - daysAgo * 86400000) }),
    );
  }

  const counts = await one<any>(db, `select (select count(*)::int from loyalty_memberships where business_id = $1) as members, (select count(*)::int from loyalty_transactions where business_id = $1) as txns`, [B]);
  console.log(`demo ready in ${((Date.now() - t0) / 1000).toFixed(1)}s: ${counts.members} members, ${counts.txns} transactions`);
}

/** Delete demo records only (businesses/customers/users flagged is_demo), then rebuild. */
export async function resetDemoData(lang: DemoLang = 'en') {
  await tx(async (q: Queryable) => {
    const ids = (await many<{ id: string }>(q, 'select id from businesses where is_demo')).map((r) => r.id);
    if (ids.length) {
      const del = async (sql: string) => q.query(sql, [ids]);
      await del('update loyalty_transactions set reverses_transaction_id = null where business_id = any($1::uuid[])');
      await del('delete from loyalty_transactions where business_id = any($1::uuid[])');
      await del('delete from reward_redemptions where business_id = any($1::uuid[])');
      await del('delete from challenge_completions where business_id = any($1::uuid[])');
      await del('delete from customer_rewards where business_id = any($1::uuid[])');
      await del('delete from campaign_events where business_id = any($1::uuid[])');
      await del('delete from referrals where business_id = any($1::uuid[])');
      await del('delete from visits where business_id = any($1::uuid[])');
      await del('delete from membership_balances where business_id = any($1::uuid[])');
      await del('delete from membership_claims where business_id = any($1::uuid[])');
      await del('delete from loyalty_operations where business_id = any($1::uuid[])');
      await del('delete from challenges where business_id = any($1::uuid[])');
      await del('update loyalty_memberships set referred_by_membership_id = null where business_id = any($1::uuid[])');
      await del('delete from loyalty_memberships where business_id = any($1::uuid[])');
      await del('delete from campaigns where business_id = any($1::uuid[])');
      await del('delete from rewards where business_id = any($1::uuid[])');
      await del('delete from loyalty_programmes where business_id = any($1::uuid[])');
      await del('delete from staff_invitations where business_id = any($1::uuid[])');
      await del('delete from business_members where business_id = any($1::uuid[])');
      await del('delete from subscriptions where business_id = any($1::uuid[])');
      await del('delete from audit_logs where business_id = any($1::uuid[])');
      await del('update businesses set logo_upload_id = null where id = any($1::uuid[])');
      await del('delete from uploads where business_id = any($1::uuid[])');
      await del('delete from businesses where id = any($1::uuid[])');
    }
    await q.query(`delete from customers where is_demo and not exists (select 1 from loyalty_memberships m where m.customer_id = customers.id)`);
    await q.query(
      `delete from users where is_demo and platform_role is null
         and not exists (select 1 from business_members bm where bm.user_id = users.id)
         and not exists (select 1 from customers c join loyalty_memberships m on m.customer_id = c.id where c.user_id = users.id)`,
    );
  });
  console.log('demo data removed');
  await seedDemo(lang);
}
