import { useState } from 'react';
import { ChevronDown, Clock, MessageSquareText, Minus, PencilLine, Plus } from 'lucide-react';
import {
  orderItemAdditions,
  orderItemIsCustomized,
  orderItemKeptIngredients,
  orderItemLabel,
  orderItemRemovals,
  orderPlaceLabel,
  type Order,
  type OrderItem,
  type OrderStatus,
} from '@food-stack/shared';
import { StatusBadge } from '../components/StatusBadge';
import { advanceOrder, useOrders } from '../orders/orders-store';
import { ADVANCE_LABEL, STATUS_LABEL } from '../orders/status';
import { useElapsedMinutes } from '../orders/useElapsedMinutes';

const COLUMNS: readonly OrderStatus[] = ['placed', 'in_preparation', 'ready'];

const changeRow = 'flex items-center gap-2 rounded-md px-2 py-1 text-lg font-bold';

/** Adições ("+ nome, nome", numa linha só) e remoções ("− nome", vermelho) do item, com ícone e cor, para o cozinheiro não perder nenhuma. */
function ItemChanges({ item }: { item: OrderItem }) {
  const additions = orderItemAdditions(item);
  const removals = orderItemRemovals(item);
  return (
    <div className="mt-2 space-y-1">
      {additions.length > 0 && (
        <p className={`${changeRow} bg-emerald-100 text-emerald-900`}>
          <Plus aria-hidden className="size-5 shrink-0" />
          <span className="min-w-0 break-words">
            <span className="sr-only">Adicionar: </span>
            {additions.join(', ')}
          </span>
        </p>
      )}
      {removals.length > 0 && (
        <ul aria-label="Tirar" className="space-y-1">
          {removals.map((removal) => (
            <li key={removal} className={`${changeRow} bg-red-100 text-red-900`}>
              <Minus aria-hidden className="size-5 shrink-0" />
              <span className="min-w-0 break-words">
                <span className="sr-only">Tirar: </span>
                {removal}
              </span>
            </li>
          ))}
        </ul>
      )}
      {item.quantity > 1 && (
        <p className="text-sm font-medium text-slate-700">
          Vale para cada uma das {item.quantity} unidades.
        </p>
      )}
    </div>
  );
}

function OrderCard({ order }: { order: Order }) {
  const ready = order.status === 'ready';
  const minutes = useElapsedMinutes(order.createdAt, !ready);
  const [error, setError] = useState<string | null>(null);
  const action =
    order.status === 'placed' || order.status === 'in_preparation' ? ADVANCE_LABEL[order.status] : null;
  const hasChanges = order.items.some(orderItemIsCustomized);
  const [showIngredients, setShowIngredients] = useState(false);
  // Item alterado já mostra o que muda no topo; a lista de ingredientes só vale para os demais.
  const hasIngredients = order.items.some(
    (item) => !orderItemIsCustomized(item) && orderItemKeptIngredients(item).length > 0,
  );

  return (
    <li className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <h3 className="text-2xl font-bold text-slate-900">
          {orderPlaceLabel(order)}
          {order.counterName && (
            <span className="block break-words text-lg font-semibold text-slate-700">
              {order.counterName}
            </span>
          )}
        </h3>
        {hasChanges && (
          <span className="flex items-center gap-1 rounded-full bg-amber-200 px-2.5 py-1 text-sm font-bold text-amber-950">
            <PencilLine aria-hidden className="size-4" />
            Com alterações
          </span>
        )}
        {!ready && (
          <span className="flex items-center gap-1 text-sm text-slate-700">
            <Clock aria-hidden className="size-4" />
            {minutes} min
          </span>
        )}
      </div>
      <ul className="mt-3 space-y-1 text-lg text-slate-900">
        {order.items.map((item) => {
          const customized = orderItemIsCustomized(item);
          const kept = orderItemKeptIngredients(item);
          return (
            <li
              key={`${item.menuItemId}|${item.size ?? ''}|${orderItemAdditions(item).join(',')}|${orderItemRemovals(item).join(',')}`}
              className={`break-words ${
                customized ? 'rounded-lg border-l-4 border-amber-600 bg-amber-50 py-2 pl-3 pr-2' : ''
              }`}
            >
              <span className="text-xl">
                <span className="font-bold tabular-nums">{item.quantity}x</span> {orderItemLabel(item)}
              </span>
              {customized && <ItemChanges item={item} />}
              {showIngredients && !customized && kept.length > 0 && (
                <span className="mt-1 block text-sm font-normal text-slate-700">
                  Ingredientes: {kept.join(', ')}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {order.notes && (
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-amber-100 px-3 py-2 text-base font-medium text-amber-900">
          <MessageSquareText aria-hidden className="mt-0.5 size-5 shrink-0" />
          <span className="min-w-0 whitespace-pre-line break-words">
            <span className="sr-only">Observação: </span>
            {order.notes}
          </span>
        </p>
      )}
      <div className="mt-4 flex items-center justify-between gap-3">
        <StatusBadge status={order.status} />
        {hasIngredients && (
          <button
            type="button"
            aria-expanded={showIngredients}
            onClick={() => setShowIngredients((current) => !current)}
            className="flex min-h-9 items-center gap-1 rounded-md border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
          >
            <ChevronDown
              aria-hidden
              className={`size-3.5 transition-transform ${showIngredients ? 'rotate-180' : ''}`}
            />
            {showIngredients ? 'Ocultar ingredientes' : 'Ver ingredientes'}
          </button>
        )}
        {action && (
          <button
            type="button"
            onClick={() => {
              setError(null);
              advanceOrder(order.id).catch((failure: unknown) =>
                setError(failure instanceof Error ? failure.message : 'Falha ao atualizar o pedido.'),
              );
            }}
            className="min-h-12 rounded-lg bg-brand-600 px-4 font-semibold text-white active:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
          >
            {action}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-red-800">
          {error}
        </p>
      )}
    </li>
  );
}

export function KitchenScreen() {
  const orders = useOrders();

  return (
    <div className="grid grid-cols-1 gap-6 p-4 md:grid-cols-3">
      {COLUMNS.map((status) => {
        const column = orders.filter((order) => order.status === status);
        return (
          <section key={status} aria-labelledby={`col-${status}`}>
            <h2 id={`col-${status}`} className="text-lg font-bold text-slate-900">
              {STATUS_LABEL[status]} <span className="text-slate-600">({column.length})</span>
            </h2>
            {column.length === 0 ? (
              <p className="mt-3 rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-600">
                Nenhum pedido.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {column.map((order) => (
                  <OrderCard key={order.id} order={order} />
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
