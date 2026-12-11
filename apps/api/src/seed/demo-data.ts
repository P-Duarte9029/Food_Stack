import { randomUUID } from 'node:crypto';
import { expectedCashCents, orderItemUnitCents } from '@food-stack/shared';
import type { Prisma } from '../generated/prisma/client';

/** Restaurante modelo para apresentações: id fixo, para o seed poder refazê-lo sem tocar em mais nada. */
export const DEMO_RESTAURANT_ID = '00000000-0000-4000-8000-0000000000d1';
export const DEMO_RESTAURANT_NAME = 'Cantina Modelo';
export const DEMO_EMAIL_DOMAIN = 'modelo.foodstack.test';

const TIMEZONE_OFFSET_MS = 3 * 60 * 60_000; // America/Sao_Paulo (UTC-3, sem horário de verão)
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const HISTORY_DAYS = 180;
const CLOSED_CASH_DAYS = 7;
const OPEN_TABLES = [2, 3, 5, 7, 9] as const;

type Method = Prisma.PaymentCreateManyInput['method'];
type Status = Prisma.OrderCreateManyInput['status'];

const FEE_BPS: Record<Method, number> = { pix: 99, credit: 320, debit: 150, cash: 0, meal_voucher: 450 };
const METHOD_WEIGHTS: ReadonlyArray<readonly [Method, number]> = [
  ['pix', 35],
  ['credit', 28],
  ['debit', 22],
  ['cash', 10],
  ['meal_voucher', 5],
];

const FIRST_NAMES = [
  'Ana', 'Bruno', 'Carla', 'Daniel', 'Elisa', 'Fábio', 'Gabriela', 'Henrique', 'Isabela', 'João', 'Karina',
  'Leandro', 'Mariana', 'Nelson', 'Olívia', 'Paulo', 'Quésia', 'Ricardo', 'Sofia', 'Thiago', 'Valéria', 'Wagner',
];
const LAST_NAMES = [
  'Almeida', 'Barros', 'Cardoso', 'Dias', 'Esteves', 'Ferraz', 'Gomes', 'Holanda', 'Ibrahim', 'Jardim', 'Klein',
  'Lopes', 'Macedo', 'Nogueira', 'Oliveira', 'Pacheco', 'Queiroz', 'Ribeiro', 'Siqueira', 'Tavares',
];
const ORDER_NOTES = [
  'Sem cebola',
  'Ponto da carne: mal passado',
  'Alérgico a amendoim',
  'Trazer o molho à parte',
  'Cliente com pressa',
  'Cortar ao meio',
];

interface DishSpec {
  name: string;
  category: string;
  price?: number;
  sizes?: Array<readonly [string, number]>;
  ingredients: Array<string | readonly [string, number]>;
  freeAddons?: number;
}

const DISHES: DishSpec[] = [
  {
    name: 'Feijoada completa',
    category: 'Pratos',
    sizes: [['Individual', 4290], ['Para dois', 7890]],
    ingredients: ['Feijão preto', ['Linguiça', 2], 'Costelinha suína', 'Arroz', 'Couve', 'Farofa', 'Laranja'],
  },
  {
    name: 'Filé à parmegiana',
    category: 'Pratos',
    price: 5490,
    ingredients: ['Filé de carne', ['Queijo muçarela', 2], 'Molho de tomate', 'Arroz', 'Batata frita'],
  },
  {
    name: 'Prato feito de frango',
    category: 'Pratos',
    price: 2890,
    ingredients: ['Frango grelhado', 'Arroz', 'Feijão', 'Salada', 'Batata frita'],
  },
  {
    name: 'Lasanha à bolonhesa',
    category: 'Pratos',
    price: 4190,
    ingredients: ['Massa', 'Carne moída', 'Molho de tomate', ['Queijo muçarela', 2], 'Presunto'],
  },
  {
    name: 'Risoto de cogumelos',
    category: 'Pratos',
    price: 4690,
    ingredients: ['Arroz arbóreo', 'Cogumelos', 'Parmesão', 'Caldo de legumes', 'Cebola'],
  },
  {
    name: 'Moqueca de peixe',
    category: 'Pratos',
    sizes: [['Individual', 5890], ['Para dois', 10490]],
    ingredients: ['Peixe', 'Leite de coco', 'Pimentão', 'Tomate', 'Cebola', 'Arroz', 'Pirão'],
  },
  {
    name: 'X-Burger artesanal',
    category: 'Lanches',
    price: 3490,
    ingredients: ['Pão brioche', 'Hambúrguer 180g', ['Queijo cheddar', 2], 'Alface', 'Tomate', 'Maionese da casa'],
    freeAddons: 1,
  },
  {
    name: 'X-Bacon',
    category: 'Lanches',
    price: 3890,
    ingredients: ['Pão brioche', 'Hambúrguer 180g', ['Bacon', 2], 'Queijo cheddar', 'Cebola caramelizada'],
    freeAddons: 1,
  },
  {
    name: 'Porção de batata frita',
    category: 'Porções',
    sizes: [['Pequena', 1800], ['Média', 2800], ['Grande', 3800]],
    ingredients: ['Batata', 'Sal', 'Óleo'],
    freeAddons: 1,
  },
  {
    name: 'Isca de peixe',
    category: 'Porções',
    price: 4290,
    ingredients: ['Tilápia', 'Farinha de rosca', 'Limão', 'Molho tártaro'],
  },
  {
    name: 'Bolinho de bacalhau',
    category: 'Porções',
    price: 3590,
    ingredients: ['Bacalhau', 'Batata', 'Salsinha', 'Cebola'],
  },
  {
    name: 'Calabresa acebolada',
    category: 'Porções',
    price: 3290,
    ingredients: ['Calabresa', 'Cebola', 'Pão'],
  },
  { name: 'Refrigerante lata', category: 'Bebidas', price: 650, ingredients: ['Refrigerante'] },
  {
    name: 'Suco natural',
    category: 'Bebidas',
    sizes: [['Pequeno', 900], ['Grande', 1400]],
    ingredients: ['Fruta da estação', 'Água', 'Açúcar'],
  },
  { name: 'Água sem gás', category: 'Bebidas', price: 400, ingredients: ['Água'] },
  { name: 'Cerveja long neck', category: 'Bebidas', price: 1200, ingredients: ['Cerveja'] },
  { name: 'Caipirinha', category: 'Bebidas', price: 2200, ingredients: ['Cachaça', 'Limão', 'Açúcar', 'Gelo'] },
  { name: 'Pudim de leite', category: 'Sobremesas', price: 1600, ingredients: ['Leite condensado', 'Leite', 'Ovos', 'Calda de caramelo'] },
  { name: 'Petit gâteau', category: 'Sobremesas', price: 2400, ingredients: ['Chocolate', 'Ovos', 'Manteiga', 'Sorvete de creme'] },
  { name: 'Brownie com sorvete', category: 'Sobremesas', price: 2200, ingredients: ['Chocolate', 'Nozes', 'Sorvete de creme'] },
];

interface AddonSpec {
  name: string;
  priceCents: number;
  /** Nomes dos pratos em que vale; ausente = todos. */
  dishes?: string[];
}

const ADDONS: AddonSpec[] = [
  { name: 'Bacon extra', priceCents: 600, dishes: ['X-Burger artesanal', 'X-Bacon', 'Porção de batata frita'] },
  { name: 'Queijo extra', priceCents: 500, dishes: ['X-Burger artesanal', 'X-Bacon', 'Filé à parmegiana', 'Lasanha à bolonhesa'] },
  { name: 'Ovo frito', priceCents: 400, dishes: ['Prato feito de frango', 'Filé à parmegiana', 'X-Burger artesanal', 'X-Bacon'] },
  { name: 'Molho especial', priceCents: 300 },
  { name: 'Farofa extra', priceCents: 500, dishes: ['Feijoada completa', 'Filé à parmegiana', 'Prato feito de frango'] },
  { name: 'Cebola caramelizada', priceCents: 400, dishes: ['X-Burger artesanal', 'X-Bacon'] },
];

export interface DemoDataset {
  restaurant: Prisma.RestaurantCreateManyInput;
  users: Prisma.UserCreateManyInput[];
  menuItems: Prisma.MenuItemCreateManyInput[];
  addons: Prisma.AddonCreateManyInput[];
  feeRates: Prisma.PaymentFeeRateCreateManyInput[];
  tableSessions: Prisma.TableSessionCreateManyInput[];
  guestChecks: Prisma.GuestCheckCreateManyInput[];
  orders: Prisma.OrderCreateManyInput[];
  orderItems: Prisma.OrderItemCreateManyInput[];
  orderItemAddons: Prisma.OrderItemAddonCreateManyInput[];
  payments: Prisma.PaymentCreateManyInput[];
  reservations: Prisma.ReservationCreateManyInput[];
  cashSessions: Prisma.CashSessionCreateManyInput[];
  cashMovements: Prisma.CashMovementCreateManyInput[];
  expenses: Prisma.ExpenseCreateManyInput[];
  /** Quem entra na apresentação e com qual perfil (as senhas são geradas à parte). */
  logins: Array<{ role: 'manager' | 'waiter' | 'cook'; name: string; email: string; active: boolean }>;
  /** Faturamento (pagamentos recebidos) por mês local, para conferência. */
  monthlyRevenueCents: Record<string, number>;
}

interface Dish {
  id: string;
  spec: DishSpec;
  sizes: string[];
  sizePrices: number[];
  priceCents: number | null;
  ingredients: string[];
  ingredientQuantities: number[];
  freeAddonQuantity: number;
}

interface Addon {
  id: string;
  name: string;
  priceCents: number;
  menuItemIds: string[];
}

interface LineSpec {
  dish: Dish;
  size: string | null;
  quantity: number;
  addons: Array<{ addon: Addon; quantity: number }>;
  removed: string[];
}

interface OrderSpec {
  table: number | null;
  counterName?: string;
  sessionId: string | null;
  checkId: string | null;
  createdById: string;
  advancedById: string | null;
  status: Status;
  createdAt: number;
  notes?: string;
  lines: LineSpec[];
}

const must = <T>(value: T | undefined, what: string): T => {
  if (value === undefined) throw new Error(`Seed: ${what} ausente`);
  return value;
};

const mulberry32 = (initial: number): (() => number) => {
  let seed = initial;
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const localDateKey = (ms: number): string => new Date(ms - TIMEZONE_OFFSET_MS).toISOString().slice(0, 10);
const localMonthKey = (ms: number): string => localDateKey(ms).slice(0, 7);
const localMidnight = (dateKey: string): number => Date.parse(`${dateKey}T00:00:00.000Z`) + TIMEZONE_OFFSET_MS;
const localWeekday = (midnightMs: number): number => new Date(midnightMs - TIMEZONE_OFFSET_MS).getUTCDay();
const atLocal = (midnightMs: number, hour: number, minute: number): number => midnightMs + (hour * 60 + minute) * MIN;
const toMs = (value: Date | string | undefined): number => {
  if (value === undefined) throw new Error('Seed: data ausente');
  return value instanceof Date ? value.getTime() : Date.parse(value);
};
const calendarDate = (midnightMs: number): Date => new Date(Date.parse(`${localDateKey(midnightMs)}T00:00:00.000Z`));

export function buildDemoDataset(options: { now: number; passwordHash: string }): DemoDataset {
  const { now, passwordHash } = options;
  const rng = mulberry32(20261211);
  const int = (min: number, max: number): number => min + Math.floor(rng() * (max - min + 1));
  const chance = (probability: number): boolean => rng() < probability;
  const pick = <T>(list: readonly T[]): T => must(list[int(0, list.length - 1)], 'item da lista');
  const weighted = <T>(entries: ReadonlyArray<readonly [T, number]>): T => {
    const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
    let draw = rng() * total;
    for (const [value, weight] of entries) {
      draw -= weight;
      if (draw < 0) return value;
    }
    return must(entries[entries.length - 1], 'última opção')[0];
  };

  const restaurantId = DEMO_RESTAURANT_ID;
  const todayMidnight = localMidnight(localDateKey(now));

  // ---- Equipe -------------------------------------------------------------
  const staffSpecs = [
    { key: 'manager', role: 'manager', name: 'Helena Prado', email: 'gerente', active: true },
    { key: 'w1', role: 'waiter', name: 'Lucas Andrade', email: 'garcom1', active: true },
    { key: 'w2', role: 'waiter', name: 'Camila Rocha', email: 'garcom2', active: true },
    { key: 'w3', role: 'waiter', name: 'Rafael Moreira', email: 'garcom3', active: true },
    { key: 'w4', role: 'waiter', name: 'Bruno Teixeira', email: 'garcom.inativo', active: false },
    { key: 'c1', role: 'cook', name: 'Antônio Reis', email: 'cozinha1', active: true },
    { key: 'c2', role: 'cook', name: 'Juliana Pires', email: 'cozinha2', active: true },
  ] as const;
  const userIds = new Map<string, string>(staffSpecs.map((spec) => [spec.key, randomUUID()]));
  const userId = (key: string): string => must(userIds.get(key), `usuário ${key}`);
  const users: Prisma.UserCreateManyInput[] = staffSpecs.map((spec) => ({
    id: userId(spec.key),
    restaurantId,
    name: spec.name,
    email: `${spec.email}@${DEMO_EMAIL_DOMAIN}`,
    passwordHash,
    role: spec.role,
    active: spec.active,
    createdAt: new Date(now - (HISTORY_DAYS + 20) * DAY),
  }));
  const logins = staffSpecs.map((spec) => ({
    role: spec.role,
    name: spec.name,
    email: `${spec.email}@${DEMO_EMAIL_DOMAIN}`,
    active: spec.active,
  }));
  const pickWaiter = (at: number): string =>
    at < now - 45 * DAY
      ? userId(weighted([['w1', 30], ['w2', 28], ['w3', 24], ['w4', 18]]))
      : userId(weighted([['w1', 36], ['w2', 33], ['w3', 31]]));
  const pickCook = (): string => userId(weighted([['c1', 55], ['c2', 40], ['manager', 5]]));

  // ---- Cardápio e adicionais ---------------------------------------------
  const dishes: Dish[] = DISHES.map((spec) => ({
    id: randomUUID(),
    spec,
    sizes: (spec.sizes ?? []).map(([size]) => size),
    sizePrices: (spec.sizes ?? []).map(([, price]) => price),
    priceCents: spec.sizes ? null : (spec.price ?? null),
    ingredients: spec.ingredients.map((entry) => (typeof entry === 'string' ? entry : entry[0])),
    ingredientQuantities: spec.ingredients.map((entry) => (typeof entry === 'string' ? 1 : entry[1])),
    freeAddonQuantity: spec.freeAddons ?? 0,
  }));
  const dishByName = new Map(dishes.map((dish) => [dish.spec.name, dish]));
  const dish = (name: string): Dish => must(dishByName.get(name), `prato ${name}`);
  const menuItems: Prisma.MenuItemCreateManyInput[] = dishes.map((entry) => ({
    id: entry.id,
    restaurantId,
    name: entry.spec.name,
    category: entry.spec.category,
    sizes: entry.sizes,
    sizePrices: entry.sizePrices,
    priceCents: entry.priceCents,
    ingredients: entry.ingredients,
    ingredientQuantities: entry.ingredientQuantities,
    freeAddonQuantity: entry.freeAddonQuantity,
  }));
  const addons: Addon[] = ADDONS.map((spec) => ({
    id: randomUUID(),
    name: spec.name,
    priceCents: spec.priceCents,
    menuItemIds: (spec.dishes ?? []).map((name) => dish(name).id),
  }));
  const addonByName = new Map(addons.map((addon) => [addon.name, addon]));
  const addon = (name: string): Addon => must(addonByName.get(name), `adicional ${name}`);
  const addonAppliesTo = (candidate: Addon, target: Dish): boolean =>
    candidate.menuItemIds.length === 0 || candidate.menuItemIds.includes(target.id);

  const mains = dishes.filter((entry) => ['Pratos', 'Lanches', 'Porções'].includes(entry.spec.category));
  const drinks = dishes.filter((entry) => entry.spec.category === 'Bebidas');
  const desserts = dishes.filter((entry) => entry.spec.category === 'Sobremesas');

  const feeRates: Prisma.PaymentFeeRateCreateManyInput[] = METHOD_WEIGHTS.map(([method]) => method)
    .filter((method) => FEE_BPS[method] > 0)
    .map((method) => ({ id: randomUUID(), restaurantId, method, rateBps: FEE_BPS[method] }));

  // ---- Acumuladores -------------------------------------------------------
  const tableSessions: Prisma.TableSessionCreateManyInput[] = [];
  const guestChecks: Prisma.GuestCheckCreateManyInput[] = [];
  const orders: Prisma.OrderCreateManyInput[] = [];
  const orderItems: Prisma.OrderItemCreateManyInput[] = [];
  const orderItemAddons: Prisma.OrderItemAddonCreateManyInput[] = [];
  const payments: Prisma.PaymentCreateManyInput[] = [];

  // ---- Montagem de pedidos -----------------------------------------------
  const line = (
    name: string,
    size: string | null = null,
    quantity = 1,
    extra: { addons?: Array<[string, number]>; removed?: string[] } = {},
  ): LineSpec => ({
    dish: dish(name),
    size,
    quantity,
    addons: (extra.addons ?? []).map(([addonName, addonQuantity]) => ({ addon: addon(addonName), quantity: addonQuantity })),
    removed: extra.removed ?? [],
  });

  const randomLine = (source: readonly Dish[], maxQuantity: number): LineSpec => {
    const chosen = pick(source);
    const size = chosen.sizes.length > 0 ? pick(chosen.sizes) : null;
    const options = addons.filter((candidate) => addonAppliesTo(candidate, chosen) && candidate.menuItemIds.length > 0);
    const withAddon = source === mains && options.length > 0 && chance(0.25);
    const removable = chosen.ingredients.length > 1 && source === mains && chance(0.08);
    return {
      dish: chosen,
      size,
      quantity: Math.min(weighted([[1, 62], [2, 28], [3, 10]]), maxQuantity),
      addons: withAddon ? [{ addon: pick(options), quantity: 1 }] : [],
      removed: removable ? [pick(chosen.ingredients)] : [],
    };
  };
  const randomLines = (): LineSpec[] => {
    const lines = [randomLine(mains, 2)];
    if (chance(0.8)) lines.push(randomLine(drinks, 3));
    if (chance(0.25)) lines.push(randomLine(desserts, 2));
    return lines;
  };

  const addOrder = (spec: OrderSpec): number => {
    const orderId = randomUUID();
    orders.push({
      id: orderId,
      restaurantId,
      table: spec.table,
      counterName: spec.counterName ?? null,
      status: spec.status,
      createdAt: new Date(spec.createdAt),
      tableSessionId: spec.sessionId,
      checkId: spec.checkId,
      createdById: spec.createdById,
      notes: spec.notes ?? null,
      advancedById: spec.advancedById,
    });
    let total = 0;
    for (const entry of spec.lines) {
      const itemId = randomUUID();
      const sizeIndex = entry.size === null ? -1 : entry.dish.sizes.indexOf(entry.size);
      const unitPriceCents = must(
        entry.size === null ? entry.dish.priceCents ?? undefined : entry.dish.sizePrices[sizeIndex],
        `preço de ${entry.dish.spec.name}`,
      );
      orderItems.push({
        id: itemId,
        orderId,
        menuItemId: entry.dish.id,
        name: entry.dish.spec.name,
        size: entry.size,
        quantity: entry.quantity,
        unitPriceCents,
        ingredients: entry.dish.ingredients,
        ingredientQuantities: entry.dish.ingredientQuantities,
        removedIngredients: entry.removed,
        freeAddonQuantity: entry.dish.freeAddonQuantity,
      });
      for (const chosen of entry.addons) {
        orderItemAddons.push({
          id: randomUUID(),
          orderItemId: itemId,
          addonId: chosen.addon.id,
          name: chosen.addon.name,
          unitPriceCents: chosen.addon.priceCents,
          quantity: chosen.quantity,
        });
      }
      const unit = must(
        orderItemUnitCents({
          unitPriceCents,
          freeAddonQuantity: entry.dish.freeAddonQuantity,
          addons: entry.addons.map((chosen) => ({ quantity: chosen.quantity, unitPriceCents: chosen.addon.priceCents })),
        }) ?? undefined,
        'preço da unidade',
      );
      total += entry.quantity * unit;
    }
    return total;
  };

  const addPayments = (sessionId: string, checkId: string | null, totalCents: number, at: number, closedById: string): void => {
    if (totalCents <= 0) return;
    const split = totalCents >= 4000 && chance(0.12);
    const parts = split ? [Math.round(totalCents / 2), totalCents - Math.round(totalCents / 2)] : [totalCents];
    for (const amountCents of parts) {
      const method = weighted(METHOD_WEIGHTS);
      payments.push({
        id: randomUUID(),
        restaurantId,
        tableSessionId: sessionId,
        checkId,
        method,
        amountCents,
        feeBps: FEE_BPS[method] > 0 ? FEE_BPS[method] : null,
        createdById: closedById,
        createdAt: new Date(at),
      });
    }
  };

  const customerName = (): string => `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
  const maybeNotes = (): string | undefined => (chance(0.1) ? pick(ORDER_NOTES) : undefined);

  // ---- Mesas fechadas (histórico) ----------------------------------------
  const closedSessionsByDay = new Map<string, string>();
  const addClosedSession = (openedAt: number): void => {
    const openerId = pickWaiter(openedAt);
    const sessionId = randomUUID();
    const table = int(1, 12);
    const checkCount = weighted([[1, 68], [2, 24], [3, 8]]);
    const guests = Array.from({ length: checkCount }, customerName);
    let sessionClosedAt = openedAt;
    const closings: Array<{ checkId: string; total: number; closedAt: number }> = [];

    guests.forEach((guest, index) => {
      const checkId = randomUUID();
      let cursor = openedAt + (index === 0 ? 0 : int(3, 15) * MIN);
      const checkOpenedAt = cursor;
      let total = 0;
      const orderCount = weighted([[1, 50], [2, 40], [3, 10]]);
      for (let n = 0; n < orderCount; n += 1) {
        cursor += int(2, 22) * MIN;
        total += addOrder({
          table,
          sessionId,
          checkId,
          createdById: chance(0.75) ? openerId : pickWaiter(openedAt),
          advancedById: pickCook(),
          status: 'delivered',
          createdAt: cursor,
          notes: maybeNotes(),
          lines: randomLines(),
        });
      }
      const closedAt = cursor + int(25, 55) * MIN;
      sessionClosedAt = Math.max(sessionClosedAt, closedAt);
      guestChecks.push({
        id: checkId,
        tableSessionId: sessionId,
        name: guest,
        openedAt: new Date(checkOpenedAt),
        closedAt: new Date(closedAt),
      });
      closings.push({ checkId, total, closedAt });
    });

    tableSessions.push({
      id: sessionId,
      restaurantId,
      table,
      customerName: must(guests[0], 'cliente'),
      openedAt: new Date(openedAt),
      closedAt: new Date(sessionClosedAt),
      openTableKey: null,
      openedById: openerId,
    });
    const paidAsTable = checkCount === 1 && chance(0.5);
    for (const closing of closings) {
      addPayments(sessionId, paidAsTable ? null : closing.checkId, closing.total, closing.closedAt, openerId);
    }
    closedSessionsByDay.set(localDateKey(openedAt), sessionId);
  };

  const dayBaseSessions = (weekday: number): number => {
    if (weekday === 6) return int(14, 19);
    if (weekday === 5) return int(11, 15);
    if (weekday === 0) return int(10, 14);
    return int(6, 9);
  };
  const serviceTime = (midnight: number): number =>
    chance(0.55)
      ? atLocal(midnight, int(11, 13), int(0, 59)) + int(0, 20) * MIN
      : atLocal(midnight, int(18, 21), int(0, 59)) + int(0, 25) * MIN;

  for (let daysAgo = HISTORY_DAYS; daysAgo >= 1; daysAgo -= 1) {
    const midnight = todayMidnight - daysAgo * DAY;
    const growth = 0.75 + 0.25 * (1 - daysAgo / HISTORY_DAYS);
    const count = Math.round(dayBaseSessions(localWeekday(midnight)) * growth);
    for (let n = 0; n < count; n += 1) addClosedSession(serviceTime(midnight));
  }
  // Hoje: só o que já terminou antes do que está aberto agora.
  const todayWindowStart = atLocal(todayMidnight, 11, 30);
  const todayWindowEnd = now - 170 * MIN;
  if (todayWindowEnd > todayWindowStart) {
    const todayCount = int(5, 8);
    for (let n = 0; n < todayCount; n += 1) {
      addClosedSession(todayWindowStart + Math.floor(rng() * (todayWindowEnd - todayWindowStart)));
    }
  }

  // Balcão: pedidos entregues nos últimos dias.
  for (let daysAgo = 60; daysAgo >= 1; daysAgo -= 1) {
    const midnight = todayMidnight - daysAgo * DAY;
    for (let n = int(0, 3); n > 0; n -= 1) {
      const at = serviceTime(midnight);
      addOrder({
        table: null,
        counterName: customerName(),
        sessionId: null,
        checkId: null,
        createdById: pickWaiter(at),
        advancedById: pickCook(),
        status: 'delivered',
        createdAt: at,
        lines: randomLines(),
      });
    }
  }

  // ---- Mesas abertas agora (cozinha e atendente com movimento) -------------
  const minutesAgo = (minutes: number): number => now - minutes * MIN;
  const openSession = (config: {
    table: number;
    openerKey: string;
    openedMinutesAgo: number;
    guests: Array<{ name: string; openedMinutesAgo?: number }>;
    orders: Array<{
      guest: number;
      minutesAgo: number;
      status: Status;
      lines: LineSpec[];
      notes?: string;
      byKey?: string;
    }>;
  }): void => {
    const sessionId = randomUUID();
    const checkIds = config.guests.map(() => randomUUID());
    tableSessions.push({
      id: sessionId,
      restaurantId,
      table: config.table,
      customerName: must(config.guests[0], 'cliente').name,
      openedAt: new Date(minutesAgo(config.openedMinutesAgo)),
      closedAt: null,
      openTableKey: `${restaurantId}:${config.table}`,
      openedById: userId(config.openerKey),
    });
    config.guests.forEach((guest, index) => {
      guestChecks.push({
        id: must(checkIds[index], 'comanda'),
        tableSessionId: sessionId,
        name: guest.name,
        openedAt: new Date(minutesAgo(guest.openedMinutesAgo ?? config.openedMinutesAgo)),
        closedAt: null,
      });
    });
    for (const entry of config.orders) {
      addOrder({
        table: config.table,
        sessionId,
        checkId: must(checkIds[entry.guest], 'comanda do pedido'),
        createdById: userId(entry.byKey ?? config.openerKey),
        advancedById: entry.status === 'placed' ? null : pickCook(),
        status: entry.status,
        createdAt: minutesAgo(entry.minutesAgo),
        notes: entry.notes,
        lines: entry.lines,
      });
    }
  };

  openSession({
    table: 3,
    openerKey: 'w1',
    openedMinutesAgo: 62,
    guests: [{ name: 'Carlos Albuquerque' }, { name: 'Marta Albuquerque', openedMinutesAgo: 50 }],
    orders: [
      { guest: 0, minutesAgo: 55, status: 'delivered', lines: [line('Feijoada completa', 'Para dois'), line('Cerveja long neck', null, 2)] },
      { guest: 1, minutesAgo: 40, status: 'delivered', lines: [line('Moqueca de peixe', 'Individual'), line('Suco natural', 'Grande')] },
      { guest: 0, minutesAgo: 14, status: 'ready', lines: [line('Pudim de leite', null, 2), line('Caipirinha')] },
      { guest: 1, minutesAgo: 5, status: 'in_preparation', lines: [line('Porção de batata frita', 'Média', 1, { addons: [['Bacon extra', 1]] })] },
      { guest: 0, minutesAgo: 1, status: 'placed', lines: [line('Refrigerante lata', null, 2)] },
    ],
  });
  openSession({
    table: 5,
    openerKey: 'w2',
    openedMinutesAgo: 34,
    guests: [{ name: 'Patrícia Lima' }],
    orders: [
      { guest: 0, minutesAgo: 22, status: 'ready', lines: [line('Risoto de cogumelos'), line('Água sem gás')] },
      { guest: 0, minutesAgo: 9, status: 'in_preparation', lines: [line('Petit gâteau')], notes: 'Sorvete à parte' },
    ],
  });
  openSession({
    table: 7,
    openerKey: 'w3',
    openedMinutesAgo: 48,
    guests: [{ name: 'Roberto Farias' }, { name: 'Sandra Farias', openedMinutesAgo: 46 }, { name: 'Téo Farias', openedMinutesAgo: 45 }],
    orders: [
      { guest: 0, minutesAgo: 34, status: 'delivered', lines: [line('Filé à parmegiana'), line('Cerveja long neck')] },
      { guest: 1, minutesAgo: 33, status: 'delivered', lines: [line('Lasanha à bolonhesa'), line('Suco natural', 'Pequeno')] },
      { guest: 2, minutesAgo: 32, status: 'delivered', lines: [line('X-Burger artesanal', null, 1, { addons: [['Queijo extra', 1]] })] },
      { guest: 2, minutesAgo: 2, status: 'placed', lines: [line('Brownie com sorvete')], notes: 'Vela de aniversário, por favor' },
    ],
  });
  openSession({
    table: 2,
    openerKey: 'w1',
    openedMinutesAgo: 12,
    guests: [{ name: 'Aline Costa' }],
    orders: [
      {
        guest: 0,
        minutesAgo: 1,
        status: 'placed',
        notes: 'Sem cebola na batata, por favor',
        lines: [
          line('X-Bacon', null, 1, { addons: [['Queijo extra', 1]], removed: ['Cebola caramelizada'] }),
          line('Porção de batata frita', 'Média'),
        ],
      },
    ],
  });
  openSession({
    table: 9,
    openerKey: 'w2',
    openedMinutesAgo: 25,
    guests: [{ name: 'Grupo Empresa Beta' }],
    orders: [
      {
        guest: 0,
        minutesAgo: 12,
        status: 'delivered',
        lines: [line('Prato feito de frango', null, 4, { addons: [['Ovo frito', 2]] }), line('Refrigerante lata', null, 4)],
        notes: 'Nota fiscal no CNPJ da empresa',
      },
    ],
  });
  for (const entry of [
    { name: 'Fernanda', status: 'ready' as const, minutes: 6, lines: [line('X-Burger artesanal'), line('Refrigerante lata')] },
    { name: 'Diego', status: 'in_preparation' as const, minutes: 3, lines: [line('Prato feito de frango')] },
    { name: 'Paulo', status: 'delivered' as const, minutes: 40, lines: [line('Calabresa acebolada'), line('Cerveja long neck')] },
  ]) {
    addOrder({
      table: null,
      counterName: entry.name,
      sessionId: null,
      checkId: null,
      createdById: userId('w3'),
      advancedById: pickCook(),
      status: entry.status,
      createdAt: minutesAgo(entry.minutes),
      lines: entry.lines,
    });
  }

  // ---- Reservas -----------------------------------------------------------
  const reservationBase = {
    restaurantId,
    createdById: userId('manager'),
    createdAt: new Date(now - DAY),
  } as const;
  const tomorrow = todayMidnight + DAY;
  const reservations: Prisma.ReservationCreateManyInput[] = [
    {
      ...reservationBase,
      id: randomUUID(),
      table: 11,
      customerName: 'Família Nogueira',
      partySize: 4,
      reservedAt: new Date(minutesAgo(40)),
      phone: '(11) 98888-1111',
      notes: 'Passou do horário: confirmar por telefone',
    },
    {
      ...reservationBase,
      id: randomUUID(),
      table: 8,
      customerName: 'Família Souza',
      partySize: 6,
      reservedAt: new Date(Math.max(now + 90 * MIN, atLocal(todayMidnight, 20, 0))),
      phone: '(11) 97777-2222',
      notes: 'Aniversário de 10 anos, pedir bolo extra',
    },
    {
      ...reservationBase,
      id: randomUUID(),
      table: 10,
      customerName: 'Rodrigo e Bianca',
      partySize: 2,
      reservedAt: new Date(Math.max(now + 150 * MIN, atLocal(todayMidnight, 21, 0))),
      phone: null,
      notes: 'Mesa perto da janela',
    },
    {
      ...reservationBase,
      id: randomUUID(),
      table: 12,
      customerName: 'Confraternização Delta',
      partySize: 12,
      reservedAt: new Date(atLocal(tomorrow, 13, 0)),
      phone: '(11) 96666-3333',
      notes: null,
    },
    {
      ...reservationBase,
      id: randomUUID(),
      table: 4,
      customerName: 'Marcela Vieira',
      partySize: 3,
      reservedAt: new Date(atLocal(tomorrow + DAY, 19, 30)),
      phone: null,
      notes: null,
    },
    {
      ...reservationBase,
      id: randomUUID(),
      table: 6,
      customerName: 'Juliano Ramos',
      partySize: 2,
      reservedAt: new Date(atLocal(todayMidnight - DAY, 20, 0)),
      phone: null,
      notes: null,
      status: 'seated',
      tableSessionId: closedSessionsByDay.get(localDateKey(todayMidnight - DAY)) ?? null,
    },
    {
      ...reservationBase,
      id: randomUUID(),
      table: 4,
      customerName: 'Evento cancelado',
      partySize: 8,
      reservedAt: new Date(atLocal(tomorrow, 20, 0)),
      phone: null,
      notes: 'Cliente desistiu',
      status: 'cancelled',
    },
  ];

  // ---- Caixa --------------------------------------------------------------
  const cashSessions: Prisma.CashSessionCreateManyInput[] = [];
  const cashMovements: Prisma.CashMovementCreateManyInput[] = [];
  const cashCountDiffs = [0, -300, 0, 450, 0, -1200, 0];
  for (let daysAgo = CLOSED_CASH_DAYS; daysAgo >= 1; daysAgo -= 1) {
    const midnight = todayMidnight - daysAgo * DAY;
    const openedAt = atLocal(midnight, 10, 30);
    const closedAt = atLocal(midnight, 23, 30);
    const sessionId = randomUUID();
    const openingCents = 15000;
    const cashSalesCents = payments
      .filter((payment) => payment.method === 'cash' && toMs(payment.createdAt) >= openedAt && toMs(payment.createdAt) <= closedAt)
      .reduce((sum, payment) => sum + payment.amountCents, 0);
    const suppliesCents = daysAgo % 3 === 0 ? 5000 : 0;
    const withdrawalsCents = 10000 + (daysAgo % 2) * 5000;
    const expectedCents = expectedCashCents({ openingCents, cashSalesCents, suppliesCents, withdrawalsCents });
    if (suppliesCents > 0) {
      cashMovements.push({
        id: randomUUID(),
        cashSessionId: sessionId,
        kind: 'supply',
        amountCents: suppliesCents,
        note: 'Reforço de troco',
        createdById: userId('manager'),
        createdAt: new Date(atLocal(midnight, 15, 0)),
      });
    }
    cashMovements.push({
      id: randomUUID(),
      cashSessionId: sessionId,
      kind: 'withdrawal',
      amountCents: withdrawalsCents,
      note: 'Sangria para o cofre',
      createdById: userId('manager'),
      createdAt: new Date(atLocal(midnight, 21, 0)),
    });
    cashSessions.push({
      id: sessionId,
      restaurantId,
      openedAt: new Date(openedAt),
      openedById: userId('manager'),
      openingCents,
      openKey: null,
      closedAt: new Date(closedAt),
      closedById: userId('manager'),
      cashSalesCents,
      suppliesCents,
      withdrawalsCents,
      expectedCents,
      countedCents: expectedCents + must(cashCountDiffs[daysAgo - 1], 'diferença de caixa'),
    });
  }
  const openCashId = randomUUID();
  const openCashAt = Math.min(atLocal(todayMidnight, 10, 30), now - 45 * MIN);
  cashSessions.push({
    id: openCashId,
    restaurantId,
    openedAt: new Date(openCashAt),
    openedById: userId('manager'),
    openingCents: 20000,
    openKey: restaurantId,
  });
  cashMovements.push(
    {
      id: randomUUID(),
      cashSessionId: openCashId,
      kind: 'supply',
      amountCents: 5000,
      note: 'Troco extra para o almoço',
      createdById: userId('manager'),
      createdAt: new Date(openCashAt + 20 * MIN),
    },
    {
      id: randomUUID(),
      cashSessionId: openCashId,
      kind: 'withdrawal',
      amountCents: 15000,
      note: 'Sangria para o cofre',
      createdById: userId('manager'),
      createdAt: new Date(openCashAt + 30 * MIN),
    },
  );

  // ---- Despesas (proporcionais ao faturamento, para o lucro ser plausível) --
  const monthlyRevenueCents: Record<string, number> = {};
  for (const payment of payments) {
    const key = localMonthKey(toMs(payment.createdAt));
    monthlyRevenueCents[key] = (monthlyRevenueCents[key] ?? 0) + payment.amountCents;
  }
  const currentMonth = localMonthKey(now);
  const monthKeys = Array.from({ length: 6 }, (_, back) => {
    const [year, month] = currentMonth.split('-').map(Number);
    const date = new Date(Date.UTC(must(year, 'ano'), must(month, 'mês') - 1 - back, 1));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
  }).reverse();
  const fullMonths = monthKeys.filter((key) => key !== currentMonth);
  const averageRevenue =
    fullMonths.reduce((sum, key) => sum + (monthlyRevenueCents[key] ?? 0), 0) / Math.max(1, fullMonths.length);
  const roundTo = (cents: number, step: number): number => Math.max(step, Math.round(cents / step) * step);
  const rent = roundTo(averageRevenue * 0.09, 10000);
  const payrollInstallment = roundTo(averageRevenue * 0.11, 10000);

  const expenses: Prisma.ExpenseCreateManyInput[] = [];
  const expense = (data: {
    description: string;
    category: Prisma.ExpenseCreateManyInput['category'];
    amountCents: number;
    dueMidnight: number;
    paid: boolean;
    recurring?: boolean;
  }): void => {
    expenses.push({
      id: randomUUID(),
      restaurantId,
      description: data.description,
      category: data.category,
      amountCents: data.amountCents,
      dueDate: calendarDate(data.dueMidnight),
      paidAt: data.paid ? new Date(atLocal(data.dueMidnight, 10, int(0, 59))) : null,
      recurring: data.recurring ?? false,
      createdById: userId('manager'),
      createdAt: new Date(Math.min(now, atLocal(data.dueMidnight, 8, 0))),
    });
  };
  for (const key of monthKeys) {
    const revenue = monthlyRevenueCents[key] ?? 0;
    const firstDay = localMidnight(`${key}-01`);
    const dayOf = (day: number): number => firstDay + (day - 1) * DAY;
    const wanted: Array<{ day: number; description: string; category: Prisma.ExpenseCreateManyInput['category']; amountCents: number }> = [
      { day: 10, description: 'Aluguel do salão', category: 'rent_utilities', amountCents: rent },
      { day: 5, description: 'Folha de pagamento (1ª parcela)', category: 'payroll', amountCents: payrollInstallment },
      { day: 20, description: 'Folha de pagamento (2ª parcela)', category: 'payroll', amountCents: payrollInstallment },
      { day: 3, description: 'Hortifruti e proteínas', category: 'supplies', amountCents: roundTo(revenue * 0.085 * (0.9 + rng() * 0.2), 100) },
      { day: 9, description: 'Fornecedor de bebidas', category: 'supplies', amountCents: roundTo(revenue * 0.07 * (0.9 + rng() * 0.2), 100) },
      { day: 16, description: 'Hortifruti e proteínas', category: 'supplies', amountCents: roundTo(revenue * 0.085 * (0.9 + rng() * 0.2), 100) },
      { day: 23, description: 'Descartáveis e limpeza', category: 'supplies', amountCents: roundTo(revenue * 0.04 * (0.9 + rng() * 0.2), 100) },
      { day: 12, description: 'Energia e água', category: 'rent_utilities', amountCents: roundTo(revenue * 0.035 * (0.9 + rng() * 0.2), 100) },
      { day: 18, description: 'Impulsionamento de anúncios', category: 'marketing', amountCents: roundTo(revenue * 0.025, 100) },
    ];
    for (const entry of wanted) {
      const dueMidnight = dayOf(entry.day);
      if (atLocal(dueMidnight, 10, 59) > now) continue;
      expense({ description: entry.description, category: entry.category, amountCents: entry.amountCents, dueMidnight, paid: true });
    }
  }
  const nextMonthFirst = localMidnight(`${localDateKey(todayMidnight + 32 * DAY).slice(0, 7)}-01`);
  expense({ description: 'Aluguel do salão', category: 'rent_utilities', amountCents: rent, dueMidnight: nextMonthFirst + 9 * DAY, paid: false, recurring: true });
  expense({ description: 'Folha de pagamento (1ª parcela)', category: 'payroll', amountCents: payrollInstallment, dueMidnight: nextMonthFirst + 4 * DAY, paid: false, recurring: true });
  expense({ description: 'Energia e água', category: 'rent_utilities', amountCents: roundTo(averageRevenue * 0.035, 100), dueMidnight: todayMidnight + 4 * DAY, paid: false, recurring: true });
  expense({ description: 'Fornecedor de bebidas', category: 'supplies', amountCents: roundTo(averageRevenue * 0.07, 100), dueMidnight: todayMidnight + 9 * DAY, paid: false });
  expense({ description: 'Manutenção da coifa', category: 'other', amountCents: 85000, dueMidnight: todayMidnight - 3 * DAY, paid: false });
  expense({ description: 'Dedetização trimestral', category: 'other', amountCents: 42000, dueMidnight: todayMidnight - 8 * DAY, paid: false });

  return {
    restaurant: {
      id: restaurantId,
      name: DEMO_RESTAURANT_NAME,
      tablesCount: 12,
      active: true,
      financeEnabled: true,
      performanceEnabled: true,
      createdAt: new Date(now - (HISTORY_DAYS + 30) * DAY),
    },
    users,
    menuItems,
    addons: addons.map((entry) => ({
      id: entry.id,
      restaurantId,
      name: entry.name,
      priceCents: entry.priceCents,
      menuItemIds: entry.menuItemIds,
    })),
    feeRates,
    tableSessions,
    guestChecks,
    orders,
    orderItems,
    orderItemAddons,
    payments,
    reservations,
    cashSessions,
    cashMovements,
    expenses,
    logins,
    monthlyRevenueCents,
  };
}

export const DEMO_OPEN_TABLES: readonly number[] = OPEN_TABLES;
