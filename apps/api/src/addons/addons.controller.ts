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
import { createAddonInputSchema, type Addon, type CreateAddonInput } from '@food-stack/shared';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../auth/session.service';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AddonsService } from './addons.service';

@Controller('addons')
export class AddonsController {
  constructor(private readonly addons: AddonsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<Addon[]> {
    return this.addons.list(user.restaurantId);
  }

  @Post()
  @Roles('manager')
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createAddonInputSchema)) body: CreateAddonInput,
  ): Promise<Addon> {
    return this.addons.create(user.restaurantId, body);
  }

  @Put(':id')
  @Roles('manager')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createAddonInputSchema)) body: CreateAddonInput,
  ): Promise<Addon> {
    return this.addons.update(user.restaurantId, id, body);
  }

  @Delete(':id')
  @Roles('manager')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.addons.remove(user.restaurantId, id);
  }
}
