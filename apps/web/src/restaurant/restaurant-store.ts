import {
  NO_MODULES,
  REALTIME_EVENTS,
  menuItemSchema,
  restaurantSettingsViewSchema,
  type CreateMenuItemInput,
  type MenuItem,
  type RestaurantModules,
  type RestaurantSettingsView,
} from '@food-stack/shared';
import { z } from 'zod';
import { request } from '../api/client';
import { socket } from '../realtime/socket';
import { createRemoteStore } from '../store/remote-store';

const menuSchema = z.array(menuItemSchema);

const menuStore = createRemoteStore<MenuItem[]>([], () => request('GET', '/menu', menuSchema), {
  key: 'menu',
  schema: menuSchema,
});

const settingsStore = createRemoteStore<RestaurantSettingsView | null>(
  null,
  () => request('GET', '/restaurant/settings', restaurantSettingsViewSchema),
  { key: 'settings', schema: restaurantSettingsViewSchema.nullable() },
);

socket.on(REALTIME_EVENTS.menuChanged, (payload: unknown) => {
  const parsed = menuSchema.safeParse(payload);
  if (parsed.success) menuStore.set(parsed.data);
});

socket.on(REALTIME_EVENTS.settingsChanged, (payload: unknown) => {
  const parsed = restaurantSettingsViewSchema.safeParse(payload);
  if (parsed.success) settingsStore.set(parsed.data);
});

export const useMenu = menuStore.use;
export const useMenuLoaded = menuStore.useLoaded;
export const useTablesCount = (): number | null => settingsStore.use()?.tablesCount ?? null;

/** Módulos opcionais ligados no restaurante; tudo desligado até as configurações chegarem. */
export const useModules = (): RestaurantModules => settingsStore.use()?.modules ?? NO_MODULES;
export const useSettingsLoaded = settingsStore.useLoaded;

const reloadMenu = async (): Promise<void> =>
  menuStore.set(await request('GET', '/menu', menuSchema));

export async function addMenuItem(input: CreateMenuItemInput): Promise<void> {
  await request('POST', '/menu', menuItemSchema, input);
  await reloadMenu();
}

export async function updateMenuItem(id: string, input: CreateMenuItemInput): Promise<void> {
  await request('PUT', `/menu/${id}`, menuItemSchema, input);
  await reloadMenu();
}

export async function removeMenuItem(id: string): Promise<void> {
  await request('DELETE', `/menu/${id}`, z.null());
  await reloadMenu();
}

export async function setTablesCount(tablesCount: number): Promise<void> {
  const settings = await request('PUT', '/restaurant/settings', restaurantSettingsViewSchema, {
    tablesCount,
  });
  settingsStore.set(settings);
}
