import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AddonsController } from './addons/addons.controller';
import { AddonsService } from './addons/addons.service';
import { AuthController } from './auth/auth.controller';
import { AuthGuard } from './auth/auth.guard';
import { ModuleGuard } from './auth/module.guard';
import { ExpensesController } from './expenses/expenses.controller';
import { ExpensesService } from './expenses/expenses.service';
import { CashController } from './finance/cash.controller';
import { CashService } from './finance/cash.service';
import { FinanceController } from './finance/finance.controller';
import { FinanceService } from './finance/finance.service';
import { OriginGuard } from './auth/origin.guard';
import { AuthModule } from './auth/session.service';
import { BootstrapService } from './bootstrap.service';
import { HealthController } from './health.controller';
import { MenuController } from './menu/menu.controller';
import { MenuService } from './menu/menu.service';
import { OrdersController } from './orders/orders.controller';
import { OrdersService } from './orders/orders.service';
import { PlatformController } from './platform/platform.controller';
import { PlatformUsersController } from './platform/platform-users.controller';
import { PlatformService } from './platform/platform.service';
import { PrismaModule } from './prisma.service';
import { RealtimeModule } from './realtime/realtime.gateway';
import { RestaurantController } from './restaurant/restaurant.controller';
import { RestaurantService } from './restaurant/restaurant.service';
import { ReservationsController } from './reservations/reservations.controller';
import { ReservationsService } from './reservations/reservations.service';
import { TableSessionsController } from './table-sessions/table-sessions.controller';
import { TableSessionsService } from './table-sessions/table-sessions.service';
import { UsersController } from './users/users.controller';
import { UsersService } from './users/users.service';

@Module({
  imports: [PrismaModule, AuthModule, RealtimeModule],
  controllers: [
    HealthController,
    AddonsController,
    AuthController,
    MenuController,
    OrdersController,
    PlatformController,
    PlatformUsersController,
    RestaurantController,
    TableSessionsController,
    ReservationsController,
    FinanceController,
    CashController,
    ExpensesController,
    UsersController,
  ],
  providers: [
    BootstrapService,
    AddonsService,
    MenuService,
    OrdersService,
    PlatformService,
    RestaurantService,
    TableSessionsService,
    ReservationsService,
    FinanceService,
    CashService,
    ExpensesService,
    UsersService,
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    // Depois do AuthGuard: precisa do usuário já identificado.
    { provide: APP_GUARD, useClass: ModuleGuard },
  ],
})
export class AppModule {}
