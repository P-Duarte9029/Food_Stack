import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { createReservationInputSchema, type CreateReservationInput, type Reservation } from '@food-stack/shared';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../auth/session.service';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ReservationsService } from './reservations.service';

@Controller('reservations')
export class ReservationsController {
  constructor(private readonly reservations: ReservationsService) {}

  @Get()
  @Roles('waiter', 'manager')
  list(@CurrentUser() user: AuthUser): Promise<Reservation[]> {
    return this.reservations.listActive(user.restaurantId);
  }

  @Post()
  @Roles('waiter', 'manager')
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createReservationInputSchema)) body: CreateReservationInput,
  ): Promise<Reservation> {
    return this.reservations.create(user, body);
  }

  @Patch(':id/cancel')
  @Roles('waiter', 'manager')
  @HttpCode(204)
  cancel(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.reservations.cancel(user.restaurantId, id);
  }
}
