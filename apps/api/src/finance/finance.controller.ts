import { Body, Controller, Get, Put } from '@nestjs/common';
import {
  updatePaymentFeesInputSchema,
  type FinanceSummary,
  type FinanceTransactions,
  type PaymentFeesView,
  type UpdatePaymentFeesInput,
} from '@food-stack/shared';
import { CurrentUser, RequiresModule, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../auth/session.service';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { FinanceService } from './finance.service';

@Controller('finance')
@Roles('manager')
@RequiresModule('finance')
export class FinanceController {
  constructor(private readonly finance: FinanceService) {}

  @Get('transactions')
  transactions(@CurrentUser() user: AuthUser): Promise<FinanceTransactions> {
    return this.finance.transactions(user.restaurantId);
  }

  @Get('fees')
  fees(@CurrentUser() user: AuthUser): Promise<PaymentFeesView> {
    return this.finance.getFees(user.restaurantId);
  }

  @Put('fees')
  updateFees(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(updatePaymentFeesInputSchema)) body: UpdatePaymentFeesInput,
  ): Promise<PaymentFeesView> {
    return this.finance.updateFees(user.restaurantId, body);
  }

  @Get('summary')
  summary(@CurrentUser() user: AuthUser): Promise<FinanceSummary> {
    return this.finance.summary(user.restaurantId);
  }
}
