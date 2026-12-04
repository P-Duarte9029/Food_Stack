import { dishIngredients, menuItemPriceCents, type DishIngredient, type MenuItem } from '@food-stack/shared';

/** Uma linha selecionável do pedido: um prato, ou um prato em um tamanho. */
export interface MenuLine {
  key: string;
  menuItemId: string;
  name: string;
  size: string | null;
  /** Preço unitário do cardápio; nulo em pratos anteriores ao preço. */
  priceCents: number | null;
  /** Ingredientes do prato com a quantidade, para o atendente poder tirar algum. */
  ingredients: readonly DishIngredient[];
  /** Adicionais sem cobrança por unidade do prato; 0 = todos cobrados. */
  freeAddonQuantity: number;
}

export const menuLines = (item: MenuItem): MenuLine[] =>
  item.sizes.length === 0
    ? [
        {
          key: item.id,
          menuItemId: item.id,
          name: item.name,
          size: null,
          priceCents: menuItemPriceCents(item, null),
          ingredients: dishIngredients(item),
          freeAddonQuantity: item.freeAddonQuantity,
        },
      ]
    : item.sizes.map((size) => ({
        key: `${item.id}|${size}`,
        menuItemId: item.id,
        name: item.name,
        size,
        priceCents: menuItemPriceCents(item, size),
        ingredients: dishIngredients(item),
        freeAddonQuantity: item.freeAddonQuantity,
      }));
