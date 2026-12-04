import { z } from 'zod';

const categoryKey = (category: string): string =>
  category
    .trim()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase('pt-BR');

export const MAX_SIZES_PER_ITEM = 6;

const sizeNameSchema = z.string().trim().min(1, 'Informe o nome do tamanho').max(20, 'Máximo de 20 caracteres');

const sizesSchema = z
  .array(sizeNameSchema)
  .max(MAX_SIZES_PER_ITEM, `Máximo de ${MAX_SIZES_PER_ITEM} tamanhos`)
  .refine(
    (sizes) => new Set(sizes.map(categoryKey)).size === sizes.length,
    'Tamanhos repetidos',
  );

export const MAX_INGREDIENTS_PER_ITEM = 30;
export const MAX_INGREDIENT_QUANTITY = 20;

const ingredientNameSchema = z
  .string()
  .trim()
  .min(1, 'Informe o nome do ingrediente')
  .max(40, 'Máximo de 40 caracteres por ingrediente');

const ingredientsSchema = z
  .array(ingredientNameSchema)
  .max(MAX_INGREDIENTS_PER_ITEM, `Máximo de ${MAX_INGREDIENTS_PER_ITEM} ingredientes`)
  .refine(
    (ingredients) => new Set(ingredients.map(categoryKey)).size === ingredients.length,
    'Ingredientes repetidos',
  );

/** Adicionais sem cobrança por unidade do prato; 0 = todos cobrados (pratos antigos). */
export const MAX_FREE_ADDON_QUANTITY = 20;
const freeAddonQuantitySchema = z
  .number()
  .int('Quantidade inválida')
  .min(0, 'A quantidade não pode ser negativa')
  .max(MAX_FREE_ADDON_QUANTITY, `Máximo de ${MAX_FREE_ADDON_QUANTITY} adicionais sem cobrança`);

const ingredientQuantitiesSchema = z
  .array(
    z
      .number()
      .int('Quantidade inválida')
      .min(1, 'A quantidade mínima é 1')
      .max(MAX_INGREDIENT_QUANTITY, `Máximo de ${MAX_INGREDIENT_QUANTITY} por ingrediente`),
  );

/** Preço em centavos (inteiro): evita erro de ponto flutuante. Teto de R$ 99.999,99. */
export const MAX_PRICE_CENTS = 9_999_999;
export const priceCentsSchema = z
  .number()
  .int('Preço inválido')
  .positive('Informe um preço maior que zero')
  .max(MAX_PRICE_CENTS, 'Preço acima do limite');

const menuItemFieldsSchema = z.object({
  name: z.string().trim().min(1, 'Informe o nome do prato').max(60, 'Máximo de 60 caracteres'),
  category: z.string().trim().min(1, 'Informe a categoria').max(30, 'Máximo de 30 caracteres'),
  // Vazio = prato sem variação de tamanho. Pratos antigos são lidos assim.
  sizes: sizesSchema.default([]),
});

/**
 * Entrada ao salvar um prato: o preço é obrigatório. Sem tamanhos vale `priceCents`; com
 * tamanhos, `sizePrices` traz um preço por tamanho, na mesma ordem de `sizes`.
 */
export const createMenuItemInputSchema = menuItemFieldsSchema
  .extend({
    priceCents: priceCentsSchema.nullish(),
    sizePrices: z.array(priceCentsSchema).default([]),
    // Ao salvar, o prato precisa de ao menos um ingrediente.
    ingredients: ingredientsSchema.min(1, 'Informe ao menos um ingrediente'),
    // Na mesma ordem de ingredients; vazio = 1 de cada (clientes antigos).
    ingredientQuantities: ingredientQuantitiesSchema.default([]),
    // Quantos adicionais, por unidade do prato, não são cobrados; vazio = nenhum.
    freeAddonQuantity: freeAddonQuantitySchema.default(0),
  })
  .superRefine((item, ctx) => {
    if (item.ingredientQuantities.length > 0 && item.ingredientQuantities.length !== item.ingredients.length) {
      ctx.addIssue({ code: 'custom', path: ['ingredientQuantities'], message: 'Informe a quantidade de cada ingrediente' });
    }
    if (item.sizes.length === 0) {
      if (item.priceCents == null) {
        ctx.addIssue({ code: 'custom', path: ['priceCents'], message: 'Informe o preço' });
      }
      if (item.sizePrices.length > 0) {
        ctx.addIssue({ code: 'custom', path: ['sizePrices'], message: 'Prato sem tamanhos não tem preço por tamanho' });
      }
    } else if (item.sizePrices.length !== item.sizes.length) {
      ctx.addIssue({ code: 'custom', path: ['sizePrices'], message: 'Informe o preço de cada tamanho' });
    }
  });
export type CreateMenuItemInput = z.infer<typeof createMenuItemInputSchema>;

/**
 * Prato como o cardápio o devolve. Pratos anteriores ao preço e aos ingredientes não têm
 * nenhum (sem backfill), então a leitura tolera a ausência: `priceCents` nulo, `sizePrices`
 * e `ingredients` vazios.
 */
export const menuItemSchema = menuItemFieldsSchema.extend({
  id: z.string().min(1),
  priceCents: z.number().int().nonnegative().nullable().default(null),
  sizePrices: z.array(z.number().int().nonnegative()).default([]),
  // Pratos anteriores aos ingredientes são lidos sem nenhum (sem backfill).
  ingredients: z.array(z.string().min(1)).default([]),
  // Pratos anteriores à quantidade são lidos com 1 de cada (sem backfill).
  ingredientQuantities: z.array(z.number().int().min(1)).default([]),
  // Pratos anteriores à franquia são lidos com 0 (todos os adicionais cobrados, sem backfill).
  freeAddonQuantity: z.number().int().min(0).default(0),
});
export type MenuItem = z.infer<typeof menuItemSchema>;

/** Ingrediente do prato com a quantidade usada. */
export interface DishIngredient {
  name: string;
  quantity: number;
}

/** Ingredientes com quantidade; sem quantidade gravada (pratos e pedidos antigos), vale 1. */
export const dishIngredients = (item: {
  ingredients?: readonly string[];
  ingredientQuantities?: readonly number[];
}): DishIngredient[] =>
  (item.ingredients ?? []).map((name, index) => ({
    name,
    quantity: item.ingredientQuantities?.[index] ?? 1,
  }));

/** "2x Queijo" quando há mais de um; só o nome quando é um. */
export const ingredientLabel = ({ name, quantity }: DishIngredient): string =>
  quantity > 1 ? `${quantity}x ${name}` : name;

export const sameSize = (a: string, b: string): boolean => categoryKey(a) === categoryKey(b);

export const sameCategory = (a: string, b: string): boolean => categoryKey(a) === categoryKey(b);

/** Nomes iguais ignorando caixa e acento (adicionais, ingredientes). */
export const sameName = (a: string, b: string): boolean => categoryKey(a) === categoryKey(b);

/** Remove duplicatas ignorando caixa e acentos, mantendo a primeira grafia encontrada. */
export const distinctCategories = (categories: readonly string[]): string[] => {
  const byKey = new Map<string, string>();
  for (const category of categories) {
    const key = categoryKey(category);
    if (!byKey.has(key)) byKey.set(key, category);
  }
  return [...byKey.values()];
};

/** Devolve a grafia de uma categoria já existente que equivale à informada. */
export const canonicalCategory = (existing: readonly string[], input: string): string =>
  existing.find((category) => sameCategory(category, input)) ?? input;

export const MAX_TABLES = 99;
export const tablesCountSchema = z.number().int().min(1).max(MAX_TABLES);

/** Preço unitário do prato no tamanho escolhido; nulo quando o prato ainda não tem preço. */
export const menuItemPriceCents = (
  item: Pick<MenuItem, 'sizes' | 'priceCents' | 'sizePrices'>,
  size: string | null | undefined,
): number | null => {
  if (item.sizes.length === 0) return item.priceCents;
  if (!size) return null;
  const index = item.sizes.findIndex((candidate) => sameSize(candidate, size));
  return index === -1 ? null : (item.sizePrices[index] ?? null);
};
