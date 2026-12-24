import { saveLoadout } from '@voyage/db';
import { z } from 'zod';
import { api } from '@/lib/api';
import { db } from '@/lib/db';

const sku = z.string().max(40);
const body = z.object({ characterSku: sku, outfitSkus: z.array(sku).max(5), backgroundSku: sku, frameSku: sku });
export const PUT = api({ body, roles: ['STUDENT'] }, async ({ user, body: loadout }) => {
  await saveLoadout(db(), user.id, loadout);
  return null;
});
