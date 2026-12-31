import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError } from './firebase';
import { MenuItem, OperationType, RestaurantSettings, RevenueRecord } from '../types/menue';

export const HERO_IMAGE_URL = '/src/assets/images/hero_menue_dining_1798719225846.jpg';

export const DISH_IMAGES = {
  tartare: '/src/assets/images/dish_tartare_atum_1798719225655.jpg',
  risoto: '/src/assets/images/dish_risoto_trufas_1798719225900.jpg',
  wagyu: '/src/assets/images/dish_wagyu_grelhado_1798719226409.jpg',
  cacau: '/src/assets/images/dish_sobremesa_cacau_1798719225588.jpg',
  negroni: '/src/assets/images/dish_coquetel_assinatura_1798719225743.jpg',
};

export const DEFAULT_SETTINGS: RestaurantSettings = {
  restaurantName: 'Menuê Maison Gastronomique',
  subtitle: 'Cozinha autoral contemporânea, serviço de mesa digital e carta de vinhos selecionada.',
  serviceFeePercent: 10,
  totalTables: 16,
  whatsappNumber: '5511999990000',
  pixKey: 'pagamentos@menue.probohubapp.com.br',
  openingHours: 'Terça a Domingo · 12h00 às 23h30',
  defaultDarkMode: false,
  lgpdEnabled: true,
};

export const INITIAL_MENU_ITEMS: Omit<MenuItem, 'updatedAt'>[] = [
  {
    id: 'entrada-tartare-atum',
    name: 'Tartare de Atum Bluefin & Ponzu Cítrico',
    category: 'Entradas',
    description:
      'Atum bluefin cortado na faca sobre mousseline de abacate orgânico, tuile crocante de gergelim tostado, brotos frescos e gotas de ponzu de yuzu.',
    price: 89,
    prepTimeMinutes: 12,
    imageUrl: DISH_IMAGES.tartare,
    pairing: 'Champagne Brut Blanc de Blancs',
    dietaryNote: 'Sem lactose · Sugestão do Chef',
    featured: true,
    available: true,
    sortOrder: 1,
  },
  {
    id: 'principal-wagyu-grelhado',
    name: 'Bife de Wagyu A4 na Brasa & Demi-Glace',
    category: 'Pratos Principais',
    description:
      'Corte nobre de Wagyu grelhado no carvão de laranjeira, redução brilhante de vinho tinto reserva, cenouras orgânicas assadas e echalote caramelizada.',
    price: 218,
    prepTimeMinutes: 24,
    imageUrl: DISH_IMAGES.wagyu,
    pairing: 'Malbec Gran Reserva Mendoza',
    dietaryNote: 'Sem glúten · Assinatura da Casa',
    featured: true,
    available: true,
    sortOrder: 2,
  },
  {
    id: 'massa-risoto-trufas',
    name: 'Risoto Carnaroli de Funghi & Trufa Negra',
    category: 'Massas & Risotos',
    description:
      'Arroz Carnaroli envelhecido cozido lentamente em caldo artesanal de cogumelos porcini, lâminas de trufa negra fresca e telha crocante de Parmigiano-Reggiano 36 meses.',
    price: 146,
    prepTimeMinutes: 20,
    imageUrl: DISH_IMAGES.risoto,
    pairing: 'Pinot Noir Borgonha',
    dietaryNote: 'Vegetariano · Sem glúten',
    featured: true,
    available: true,
    sortOrder: 3,
  },
  {
    id: 'sobremesa-esfera-cacau',
    name: 'Esfera de Cacau Belga 70% & Avelã',
    category: 'Sobremesas',
    description:
      'Entremet arquitetônico de chocolate belga 70% com folha de ouro comestível, crocante de praliné de avelãs piemontesas e creme inglês de café espresso.',
    price: 68,
    prepTimeMinutes: 10,
    imageUrl: DISH_IMAGES.cacau,
    pairing: 'Vinho do Porto Tawny 20 Anos',
    dietaryNote: 'Contém oleaginosas · Exclusivo',
    featured: true,
    available: true,
    sortOrder: 4,
  },
  {
    id: 'drink-negroni-defumado',
    name: 'Negroni Defumado em Carvalho & Laranja Sanguínea',
    category: 'Drinks & Vinhos',
    description:
      'Gin botânico artesanal, vermute tinto envelhecido, bitter italiano descansado em barril de carvalho, servido sobre esfera de gelo cristalino com twist flambado.',
    price: 64,
    prepTimeMinutes: 6,
    imageUrl: DISH_IMAGES.negroni,
    pairing: 'Ideal para abertura de jantar',
    dietaryNote: 'Coquetelaria Autoral',
    featured: true,
    available: true,
    sortOrder: 5,
  },
  {
    id: 'entrada-burrata-trufada',
    name: 'Burrata Artesanal da Puglia & Figos Assados',
    category: 'Entradas',
    description:
      'Burrata cremosa servida em temperatura ambiente com figos caramelizados no mel silvestre, azeite extravirgem de trufa branca e focaccia de fermentação natural.',
    price: 78,
    prepTimeMinutes: 10,
    imageUrl: '',
    pairing: 'Sauvignon Blanc Vale do Loire',
    dietaryNote: 'Vegetariano · Produção local',
    featured: false,
    available: true,
    sortOrder: 6,
  },
  {
    id: 'principal-robalo-miso',
    name: 'Robalo Selvagem Confitado & Purê de Baroa',
    category: 'Pratos Principais',
    description:
      'Posta alta de robalo selvagem com pele crocante, mousseline aveludada de mandioquinha baroa, emulsão de limão-siciliano e aspargos grelhados.',
    price: 164,
    prepTimeMinutes: 22,
    imageUrl: '',
    pairing: 'Chardonnay Reserva Barricado',
    dietaryNote: 'Sem glúten · Pesca sustentável',
    featured: false,
    available: true,
    sortOrder: 7,
  },
  {
    id: 'massa-agnolotti-lagosta',
    name: 'Agnolotti Artesanal de Lagosta & Bisque',
    category: 'Massas & Risotos',
    description:
      'Massa fresca recheada com lagosta ao vinho branco, finalizada em bisque reduzido com manteiga de garrafa e ovas de tobiko.',
    price: 172,
    prepTimeMinutes: 18,
    imageUrl: '',
    pairing: 'Chablis Premier Cru',
    dietaryNote: 'Frutos do mar · Massa fresca',
    featured: false,
    available: true,
    sortOrder: 8,
  },
  {
    id: 'sobremesa-mil-folhas-baunilha',
    name: 'Mil-Folhas de Baunilha de Madagascar',
    category: 'Sobremesas',
    description:
      'Camadas caramelizadas de massa folhada francesa, creme diplomata com favas frescas de baunilha e calda morna de caramelo com flor de sal.',
    price: 58,
    prepTimeMinutes: 8,
    imageUrl: '',
    pairing: 'Sauternes Colheita Tardia',
    dietaryNote: 'Vegetariano · Feito na hora',
    featured: false,
    available: true,
    sortOrder: 9,
  },
  {
    id: 'drink-taca-brunello',
    name: 'Brunello di Montalcino DOCG (Taça 150ml)',
    category: 'Drinks & Vinhos',
    description:
      'Safra selecionada pela adega climatizada Menuê, servido via sistema Coravin preservando notas de cereja negra, tabaco fino e taninos sedosos.',
    price: 112,
    prepTimeMinutes: 4,
    imageUrl: '',
    pairing: 'Harmoniza com Wagyu e Risoto de Trufas',
    dietaryNote: 'Adega Climatizada · Toscana',
    featured: false,
    available: true,
    sortOrder: 10,
  },
];

// Realistic historical baseline for the Admin Revenue Chart (Daily, Weekly, Monthly, Annual)
export function buildHistoricalRevenueBaseline(): RevenueRecord[] {
  const now = new Date();
  const records: RevenueRecord[] = [];

  // Last 14 daily entries (drives Diario & Semanal charts cleanly)
  const dailyAmounts = [
    4820, 5340, 4190, 6280, 7950, 11420, 9860,
    5120, 5690, 4980, 6740, 8920, 12650, 10480,
  ];
  const dailyOrders = [18, 21, 16, 24, 29, 41, 35, 19, 22, 19, 26, 32, 46, 38];

  for (let i = 13; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const idx = 13 - i;
    records.push({
      id: `hist-day-${iso}`,
      dateIso: iso,
      amount: dailyAmounts[idx],
      ordersCount: dailyOrders[idx],
      paymentMethod: idx % 3 === 0 ? 'pix' : idx % 3 === 1 ? 'cartao_credito' : 'misto',
      source: 'historico',
      label: `Fechamento ${iso}`,
      createdAt: d,
    });
  }

  // Monthly entries across the last 11 previous months (drives Mensal & Anual charts)
  const monthlyTotals = [
    142500, 158200, 164800, 171400, 189300, 204600,
    196200, 212800, 228400, 241900, 256300,
  ];
  const monthlyOrders = [512, 560, 588, 610, 665, 718, 690, 745, 798, 842, 895];

  for (let m = 11; m >= 1; m--) {
    const d = new Date(now.getFullYear(), now.getMonth() - m, 15);
    const iso = d.toISOString().slice(0, 10);
    const idx = 11 - m;
    records.push({
      id: `hist-month-${iso}`,
      dateIso: iso,
      amount: monthlyTotals[idx],
      ordersCount: monthlyOrders[idx],
      paymentMethod: 'misto',
      source: 'historico',
      label: `Consolidado ${iso.slice(0, 7)}`,
      createdAt: d,
    });
  }

  // Prior 2 years consolidated entries for the Anual view
  const priorYears = [
    { year: now.getFullYear() - 2, amount: 1780400, orders: 6420 },
    { year: now.getFullYear() - 1, amount: 2295800, orders: 8140 },
  ];
  for (const py of priorYears) {
    const d = new Date(py.year, 6, 15);
    const iso = `${py.year}-07-15`;
    records.push({
      id: `hist-year-${py.year}`,
      dateIso: iso,
      amount: py.amount,
      ordersCount: py.orders,
      paymentMethod: 'misto',
      source: 'historico',
      label: `Exercício ${py.year}`,
      createdAt: d,
    });
  }

  return records;
}

const SEED_SENTINEL_KEY = 'menue_firestore_seeded_v2';

/**
 * Guarded, idempotent one-time seed for initial menu items & settings in Firestore.
 * Uses strictly ASCII document IDs matching firestore.rules isValidId().
 */
export async function ensureInitialDataSeeded(): Promise<void> {
  if (typeof window !== 'undefined' && localStorage.getItem(SEED_SENTINEL_KEY) === '1') {
    return;
  }

  try {
    const settingsRef = doc(db, 'restaurantSettings', 'main');
    const [settingsSnap, existingMenuSnap] = await Promise.all([
      getDoc(settingsRef),
      getDocs(query(collection(db, 'menuItems'), where('price', '>', 0), limit(1))),
    ]);

    if (!settingsSnap.exists() || existingMenuSnap.empty) {
      const batch = writeBatch(db);
      if (!settingsSnap.exists()) {
        batch.set(settingsRef, {
          ...DEFAULT_SETTINGS,
          updatedAt: serverTimestamp(),
        });
      }
      if (existingMenuSnap.empty) {
        for (const item of INITIAL_MENU_ITEMS) {
          const { id, ...rest } = item;
          batch.set(doc(db, 'menuItems', id), {
            ...rest,
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
    }

    // Seed one today baseline revenue document only if it does not yet exist (revenueRecords is immutable)
    const todayIso = new Date().toISOString().slice(0, 10);
    const revRef = doc(db, 'revenueRecords', `abertura-${todayIso}`);
    const revSnap = await getDoc(revRef);
    if (!revSnap.exists()) {
      await setDoc(revRef, {
        dateIso: todayIso,
        amount: 3480,
        ordersCount: 12,
        paymentMethod: 'misto',
        source: 'historico',
        label: 'Serviço Almoço (Turno 1)',
        createdAt: serverTimestamp(),
      });
    }

    if (typeof window !== 'undefined') {
      localStorage.setItem(SEED_SENTINEL_KEY, '1');
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'restaurantSettings/main');
  }
}
