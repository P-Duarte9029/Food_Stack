import { randomBytes } from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { hashPassword } from '../auth/password';
import { parseEnv } from '../env';
import { PrismaClient } from '../generated/prisma/client';
import { buildDemoDataset, DEMO_RESTAURANT_ID, DEMO_RESTAURANT_NAME } from './demo-data';

const CHUNK = 2000;

const chunks = <T>(rows: readonly T[]): T[][] => {
  const parts: T[][] = [];
  for (let start = 0; start < rows.length; start += CHUNK) parts.push(rows.slice(start, start + CHUNK));
  return parts;
};

const money = (cents: number): string =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/**
 * Refaz o restaurante modelo (id fixo) com seis meses de histórico e movimento de hoje. Só toca nos dados
 * desse restaurante. A senha dos logins é gerada a cada execução e mostrada uma única vez no terminal:
 * nunca é gravada em arquivo.
 */
async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('O seed do restaurante modelo não roda em produção.');
  }
  const env = parseEnv(process.env);
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });

  try {
    const password = randomBytes(12).toString('base64url');
    const dataset = buildDemoDataset({ now: Date.now(), passwordHash: await hashPassword(password) });
    const where = { restaurantId: DEMO_RESTAURANT_ID };

    // Limpeza do restaurante modelo, de baixo para cima (respeita as chaves estrangeiras).
    await prisma.payment.deleteMany({ where });
    await prisma.order.deleteMany({ where }); // itens e adicionais saem em cascata
    await prisma.guestCheck.deleteMany({ where: { tableSession: where } });
    await prisma.tableSession.deleteMany({ where });
    await prisma.cashSession.deleteMany({ where }); // movimentos saem em cascata
    await prisma.expense.deleteMany({ where });
    await prisma.reservation.deleteMany({ where });
    await prisma.paymentFeeRate.deleteMany({ where });
    await prisma.addon.deleteMany({ where });
    await prisma.menuItem.deleteMany({ where });
    await prisma.user.deleteMany({ where }); // sessões saem em cascata
    await prisma.restaurant.deleteMany({ where: { id: DEMO_RESTAURANT_ID } });

    await prisma.restaurant.create({ data: dataset.restaurant });
    await prisma.user.createMany({ data: dataset.users });
    await prisma.menuItem.createMany({ data: dataset.menuItems });
    await prisma.addon.createMany({ data: dataset.addons });
    await prisma.paymentFeeRate.createMany({ data: dataset.feeRates });
    for (const part of chunks(dataset.tableSessions)) await prisma.tableSession.createMany({ data: part });
    for (const part of chunks(dataset.guestChecks)) await prisma.guestCheck.createMany({ data: part });
    for (const part of chunks(dataset.orders)) await prisma.order.createMany({ data: part });
    for (const part of chunks(dataset.orderItems)) await prisma.orderItem.createMany({ data: part });
    for (const part of chunks(dataset.orderItemAddons)) await prisma.orderItemAddon.createMany({ data: part });
    for (const part of chunks(dataset.payments)) await prisma.payment.createMany({ data: part });
    await prisma.reservation.createMany({ data: dataset.reservations });
    await prisma.cashSession.createMany({ data: dataset.cashSessions });
    await prisma.cashMovement.createMany({ data: dataset.cashMovements });
    await prisma.expense.createMany({ data: dataset.expenses });

    console.log(`\nRestaurante modelo pronto: ${DEMO_RESTAURANT_NAME}`);
    console.log(
      `  ${dataset.tableSessions.length} mesas, ${dataset.orders.length} pedidos, ${dataset.payments.length} pagamentos, ` +
        `${dataset.expenses.length} despesas, ${dataset.reservations.length} reservas`,
    );
    console.log('  Faturamento por mês (pagamentos recebidos):');
    for (const [month, cents] of Object.entries(dataset.monthlyRevenueCents).sort()) {
      console.log(`    ${month}  ${money(cents)}`);
    }
    console.log('\nLogins (a mesma senha vale para todos; ela não é gravada em lugar nenhum):');
    for (const login of dataset.logins) {
      console.log(`  ${login.role.padEnd(8)} ${login.email}${login.active ? '' : '  (inativo, não consegue entrar)'}`);
    }
    console.log(`  senha:   ${password}\n`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
