import { Controller, Get } from '@nestjs/common';
import type { FinanceSummary } from '@food-stack/shared';
import { CurrentUser, RequiresModule, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../auth/session.service';
import { FinanceService } from './finance.service';

@Controller('finance')
@Roles('manager')
@RequiresModule('finance')
export class FinanceController {
  constructor(private readonly finance: FinanceService) {}

  @Get('summary')
  summary(@CurrentUser() user: AuthUser): Promise<FinanceSummary> {
    return this.finance.summary(user.restaurantId);
  }
}
