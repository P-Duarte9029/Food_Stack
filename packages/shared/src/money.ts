const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Formata centavos como moeda brasileira: 1250 vira "R$ 12,50". */
export const formatPriceCents = (cents: number): string => brl.format(cents / 100);
