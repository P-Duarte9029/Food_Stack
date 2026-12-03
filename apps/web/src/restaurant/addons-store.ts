import {
  REALTIME_EVENTS,
  addonSchema,
  type Addon,
  type CreateAddonInput,
} from '@food-stack/shared';
import { z } from 'zod';
import { request } from '../api/client';
import { socket } from '../realtime/socket';
import { createRemoteStore } from '../store/remote-store';

const addonsSchema = z.array(addonSchema);

const store = createRemoteStore<Addon[]>([], () => request('GET', '/addons', addonsSchema), {
  key: 'addons',
  schema: addonsSchema,
});

socket.on(REALTIME_EVENTS.addonsChanged, (payload: unknown) => {
  const parsed = addonsSchema.safeParse(payload);
  if (parsed.success) store.set(parsed.data);
});

/** Catálogo de adicionais do restaurante (com cópia local para uso offline). */
export const useAddons = store.use;

const reload = async (): Promise<void> => store.set(await request('GET', '/addons', addonsSchema));

export async function addAddon(input: CreateAddonInput): Promise<void> {
  await request('POST', '/addons', addonSchema, input);
  await reload();
}

export async function updateAddon(id: string, input: CreateAddonInput): Promise<void> {
  await request('PUT', `/addons/${id}`, addonSchema, input);
  await reload();
}

export async function removeAddon(id: string): Promise<void> {
  await request('DELETE', `/addons/${id}`, z.null());
  await reload();
}
