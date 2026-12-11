import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { expenseInputSchema, type Expense, type ExpenseInput } from '@food-stack/shared';
import { CurrentUser, RequiresModule, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../auth/session.service';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ExpensesService } from './expenses.service';

@Controller('expenses')
@Roles('manager')
@RequiresModule('finance')
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<Expense[]> {
    return this.expenses.list(user.restaurantId);
  }

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(expenseInputSchema)) body: ExpenseInput,
  ): Promise<Expense> {
    return this.expenses.create(user.restaurantId, user.id, body);
  }

  @Put(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(expenseInputSchema)) body: ExpenseInput,
  ): Promise<Expense> {
    return this.expenses.update(user.restaurantId, id, body);
  }

  @Post(':id/pay')
  @HttpCode(200)
  pay(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<Expense> {
    return this.expenses.pay(user.restaurantId, id);
  }

  @Post(':id/unpay')
  @HttpCode(200)
  unpay(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<Expense> {
    return this.expenses.unpay(user.restaurantId, id);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.expenses.remove(user.restaurantId, id);
  }
}
