import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  REALTIME_EVENTS,
  RESERVATION_PAST_TOLERANCE_MS,
  type CreateReservationInput,
  type Reservation,
} from '@food-stack/shared';
import type { AuthUser } from '../auth/session.service';
import { PrismaService } from '../prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { reservationSelect, toReservation } from './reservation.mapper';

const isUniqueViolation = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';

@Injectable()
export class ReservationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
  ) {}

  /** Reservas que ainda aguardam o cliente, da mais cedo para a mais tarde. */
  async listActive(restaurantId: string): Promise<Reservation[]> {
    const records = await this.prisma.reservation.findMany({
      where: { restaurantId, status: 'active' },
      orderBy: { reservedAt: 'asc' },
      select: reservationSelect,
    });
    return records.map(toReservation);
  }

  async create(user: AuthUser, input: CreateReservationInput): Promise<Reservation> {
    const { restaurantId } = user;
    if (input.id) {
      const existing = await this.findForRetry(restaurantId, input.id);
      if (existing) return existing;
    }

    const reservedAt = new Date(input.reservedAt);
    if (reservedAt.getTime() < Date.now() - RESERVATION_PAST_TOLERANCE_MS) {
      throw new BadRequestException('A reserva precisa ser para um horário futuro');
    }
    const restaurant = await this.prisma.restaurant.findUniqueOrThrow({
      where: { id: restaurantId },
      select: { tablesCount: true },
    });
    if (input.table > restaurant.tablesCount) throw new BadRequestException('Mesa inexistente');

    let reservation: Reservation;
    try {
      reservation = toReservation(
        await this.prisma.reservation.create({
          data: {
            id: input.id,
            restaurantId,
            table: input.table,
            customerName: input.customerName,
            partySize: input.partySize,
            reservedAt,
            phone: input.phone,
            notes: input.notes,
            createdById: user.id,
          },
          select: reservationSelect,
        }),
      );
    } catch (error) {
      // Dois reenvios simultâneos do mesmo id: o segundo apenas devolve a reserva já criada.
      const existing = input.id && isUniqueViolation(error) ? await this.findForRetry(restaurantId, input.id) : null;
      if (existing) return existing;
      throw error;
    }
    await this.publishChange(restaurantId);
    return reservation;
  }

  /** Cancela uma reserva ativa; cancelar de novo não é erro, e uma já atendida não pode ser cancelada. */
  async cancel(restaurantId: string, id: string): Promise<void> {
    const { count } = await this.prisma.reservation.updateMany({
      where: { id, restaurantId, status: 'active' },
      data: { status: 'cancelled' },
    });
    if (count > 0) {
      await this.publishChange(restaurantId);
      return;
    }
    const existing = await this.prisma.reservation.findFirst({
      where: { id, restaurantId },
      select: { status: true },
    });
    if (!existing) throw new NotFoundException('Reserva não encontrada');
    if (existing.status === 'seated') throw new ConflictException('A reserva já foi atendida');
  }

  /**
   * Marca a reserva como atendida pela mesa aberta. Só vale para reserva ativa da mesma mesa do
   * mesmo restaurante; qualquer outro caso é ignorado, para nunca impedir a abertura da mesa.
   */
  async markSeated(restaurantId: string, reservationId: string, session: { id: string; table: number }): Promise<void> {
    const { count } = await this.prisma.reservation.updateMany({
      where: { id: reservationId, restaurantId, table: session.table, status: 'active' },
      data: { status: 'seated', tableSessionId: session.id },
    });
    if (count > 0) await this.publishChange(restaurantId);
  }

  private async findForRetry(restaurantId: string, id: string): Promise<Reservation | null> {
    const record = await this.prisma.reservation.findFirst({
      where: { id, restaurantId },
      select: reservationSelect,
    });
    return record ? toReservation(record) : null;
  }

  private async publishChange(restaurantId: string): Promise<void> {
    this.realtime.publish(restaurantId, REALTIME_EVENTS.reservationsChanged, await this.listActive(restaurantId));
  }
}
