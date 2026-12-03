import { TriangleAlert } from 'lucide-react';
import {
  formatPriceCents,
  orderItemExtras,
  orderItemLabel,
  orderItemUnitCents,
  type TableBill,
} from '@food-stack/shared';

const NO_PRICE = 'Sem preço';

/** Consumo da mesa ou da comanda, com o total, para o atendente conferir antes de fechar. */
export function BillSummary({ bill }: { bill: TableBill }) {
  const showCheckNames = bill.checks.length > 1;
  const empty = bill.checks.every((check) => check.items.length === 0);

  return (
    <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <h4 className="text-sm font-bold text-slate-900">Consumo</h4>
      {empty ? (
        <p className="mt-1 text-sm text-slate-700">Nenhum pedido registrado.</p>
      ) : (
        bill.checks.map((check) => (
          <section key={check.checkId ?? 'mesa'} className="mt-2">
            {showCheckNames && (
              <h5 className="flex items-baseline justify-between gap-2 text-sm font-semibold text-slate-900">
                <span className="min-w-0 break-words">{check.name}</span>
                <span className="shrink-0 tabular-nums">{formatPriceCents(check.totalCents)}</span>
              </h5>
            )}
            {check.items.length > 0 && (
              <ul className="mt-1 space-y-1 text-sm text-slate-800">
                {check.items.map((item) => (
                  <li
                    key={`${item.menuItemId}|${item.size ?? ""}|${item.unitPriceCents ?? ""}|${orderItemExtras(item).join(",")}`}
                    className="flex items-baseline justify-between gap-2"
                  >
                    <span className="min-w-0 break-words">
                      {item.quantity}x {orderItemLabel(item)}
                      {orderItemExtras(item).map((extra) => (
                        <span key={extra} className="block text-slate-600">
                          {extra}
                        </span>
                      ))}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {orderItemUnitCents(item) === null
                        ? NO_PRICE
                        : formatPriceCents(item.quantity * (orderItemUnitCents(item) ?? 0))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))
      )}
      <p className="mt-3 flex items-baseline justify-between gap-2 border-t border-slate-200 pt-2 font-bold text-slate-900">
        <span>{bill.hasUnpricedItems ? 'Total parcial' : 'Total'}</span>
        <span className="tabular-nums">{formatPriceCents(bill.totalCents)}</span>
      </p>
      {bill.hasUnpricedItems && (
        <p className="mt-2 flex items-start gap-1.5 text-sm font-medium text-amber-900">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          Há itens sem preço: o total não os inclui.
        </p>
      )}
      {bill.undeliveredOrders > 0 && (
        <p className="mt-2 flex items-start gap-1.5 text-sm font-medium text-amber-900">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {bill.undeliveredOrders === 1
            ? 'Há 1 pedido ainda não entregue.'
            : `Há ${bill.undeliveredOrders} pedidos ainda não entregues.`}
        </p>
      )}
    </div>
  );
}
