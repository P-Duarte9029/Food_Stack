import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import {
  cashMovementInputSchema,
  closeCashInputSchema,
  openCashInputSchema,
  type CashMovementInput,
  type CashState,
  type CloseCashInput,
  type OpenCashInput,
} from '@food-stack/shared';
import { CurrentUser, RequiresModule, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../auth/session.service';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { CashService } from './cash.service';

@Controller('finance/cash')
@Roles('manager')
@RequiresModule('finance')
export class CashController {
  constructor(private readonly cash: CashService) {}

  @Get()
  state(@CurrentUser() user: AuthUser): Promise<CashState> {
    return this.cash.state(user.restaurantId);
  }

  @Post('open')
  open(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(openCashInputSchema)) body: OpenCashInput,
  ): Promise<CashState> {
    return this.cash.open(user, body);
  }

  @Post('movements')
  movement(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(cashMovementInputSchema)) body: CashMovementInput,
  ): Promise<CashState> {
    return this.cash.addMovement(user, body);
  }

  @Post('close')
  @HttpCode(200)
  close(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(closeCashInputSchema)) body: CloseCashInput,
  ): Promise<CashState> {
    return this.cash.close(user, body);
  }
}
