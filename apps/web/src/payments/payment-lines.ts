import {
  MAX_PAYMENTS_PER_CLOSE,
  formatPriceCents,
  paymentDifferenceCents,
  type PaymentInput,
  type PaymentMethod,
} from '@food-stack/shared';
import { centsToInput, parsePriceToCents } from '../lib/price';

/** Uma forma de pagamento da conta como o atendente a edita: o valor é o texto digitado. */
export interface PaymentLine {
  id: string;
  method: PaymentMethod | null;
  amount: string;
}

export interface PaymentCheck {
  /** Pagamentos prontos para enviar; vazio enquanto houver linha incompleta. */
  payments: PaymentInput[];
  /** Falta pagar (positivo) ou sobra (negativo), considerando só as linhas com valor válido. */
  differenceCents: number;
  /** Primeiro motivo para não confirmar; nulo quando a conta fecha. */
  problem: string | null;
  valid: boolean;
}

export const firstLine = (id: string, dueCents: number): PaymentLine => ({
  id,
  method: null,
  amount: dueCents > 0 ? centsToInput(dueCents) : '',
});

const parsedAmount = (line: PaymentLine): number | null => {
  const cents = parsePriceToCents(line.amount);
  return cents !== null && cents > 0 ? cents : null;
};

/** Confere as linhas contra o valor a pagar. Conta de R$ 0 não pede pagamento e as linhas são ignoradas. */
export function checkPayments(dueCents: number, lines: readonly PaymentLine[]): PaymentCheck {
  if (dueCents === 0) return { payments: [], differenceCents: 0, problem: null, valid: true };

  const filled = lines.flatMap((line) => {
    const amountCents = parsedAmount(line);
    return amountCents === null ? [] : [{ method: line.method, amountCents }];
  });
  const differenceCents = paymentDifferenceCents(dueCents, filled);

  let problem: string | null = null;
  if (lines.some((line) => line.method === null)) problem = 'Escolha a forma de pagamento.';
  else if (lines.some((line) => parsedAmount(line) === null)) problem = 'Informe o valor de cada forma.';
  else if (lines.length > MAX_PAYMENTS_PER_CLOSE) problem = 'Divida em no máximo 5 formas.';
  else if (differenceCents > 0) problem = `Falta ${formatPriceCents(differenceCents)} para fechar a conta.`;
  else if (differenceCents < 0) problem = `Passou ${formatPriceCents(-differenceCents)} do valor da conta.`;

  const payments = problem === null ? lines.flatMap((line) => paymentOf(line)) : [];
  return { payments, differenceCents, problem, valid: problem === null };
}

const paymentOf = (line: PaymentLine): PaymentInput[] => {
  const amountCents = parsedAmount(line);
  return line.method !== null && amountCents !== null ? [{ method: line.method, amountCents }] : [];
};

/** Nova linha já com o que falta pagar, para dividir a conta sem refazer a conta de cabeça. */
export function addLine(lines: readonly PaymentLine[], dueCents: number, id: string): PaymentLine[] {
  if (lines.length >= MAX_PAYMENTS_PER_CLOSE) return [...lines];
  const { differenceCents } = checkPayments(dueCents, lines);
  return [...lines, { id, method: null, amount: differenceCents > 0 ? centsToInput(differenceCents) : '' }];
}

export const removeLine = (lines: readonly PaymentLine[], id: string): PaymentLine[] =>
  lines.length <= 1 ? [...lines] : lines.filter((line) => line.id !== id);

export const setLineMethod = (lines: readonly PaymentLine[], id: string, method: PaymentMethod): PaymentLine[] =>
  lines.map((line) => (line.id === id ? { ...line, method } : line));

export const setLineAmount = (lines: readonly PaymentLine[], id: string, amount: string): PaymentLine[] =>
  lines.map((line) => (line.id === id ? { ...line, amount } : line));
