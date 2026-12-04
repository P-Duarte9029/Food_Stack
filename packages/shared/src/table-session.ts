import { z } from 'zod';

export const CUSTOMER_NAME_MAX_LENGTH = 40;

export const customerNameSchema = z
  .string()
  .trim()
  .min(1, 'Informe o nome do cliente')
  .max(CUSTOMER_NAME_MAX_LENGTH, `Máximo de ${CUSTOMER_NAME_MAX_LENGTH} caracteres`);

export const openTableSessionInputSchema = z.object({
  // Gerado no cliente: torna o reenvio da fila offline idempotente.
  id: z.string().uuid().optional(),
  table: z.number().int().positive(),
  customerName: customerNameSchema,
  // Id da primeira comanda, gerado no cliente para a fila offline referenciá-la.
  checkId: z.string().uuid().optional(),
  // Reserva atendida por esta abertura (opcional); o servidor ignora se não valer mais.
  reservationId: z.string().uuid().optional(),
});
export type OpenTableSessionInput = z.infer<typeof openTableSessionInputSchema>;

export const addGuestCheckInputSchema = z.object({
  // Gerado no cliente: torna o reenvio da fila offline idempotente.
  id: z.string().uuid().optional(),
  name: customerNameSchema,
});
export type AddGuestCheckInput = z.infer<typeof addGuestCheckInputSchema>;

/** Comanda: a conta de uma pessoa dentro da mesa aberta. */
export const guestCheckSchema = z.object({
  id: z.string().min(1),
  name: customerNameSchema,
});
export type GuestCheck = z.infer<typeof guestCheckSchema>;

/**
 * Mesa aberta: ocupação de uma mesa até ser fechada. `customerName` é quem abriu a
 * mesa; `checks` são as comandas abertas (vazio em mesas abertas antes das comandas);
 * `openedById` é o atendente que abriu (nulo em mesas antigas).
 */
export const tableSessionSchema = openTableSessionInputSchema.omit({ checkId: true, reservationId: true }).extend({
  id: z.string().min(1),
  openedAt: z.string().datetime(),
  openedById: z.string().min(1).nullable().default(null),
  checks: z.array(guestCheckSchema).default([]),
});
export type TableSession = z.infer<typeof tableSessionSchema>;

/**
 * Fechar a mesa ou uma comanda: o gerente fecha qualquer uma; os demais, só as mesas
 * que abriram. Mesas antigas, sem autor, só o gerente fecha.
 */
export const canCloseTableSession = (
  session: Pick<TableSession, 'openedById'>,
  user: { id: string; role: string } | null,
): boolean =>
  user !== null && (user.role === 'manager' || session.openedById === user.id);
