import type { ReactNode } from 'react';

/**
 * Bloco que abre e fecha com transição de altura. Fechado, fica `inert`: sem foco e fora da leitura de
 * tela. A folga negativa/positiva do miolo evita cortar o anel de foco dos campos pelo `overflow-hidden`.
 */
export function Collapsible({ id, open, children }: { id: string; open: boolean; children: ReactNode }) {
  return (
    <div
      id={id}
      inert={!open}
      className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${
        open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
      }`}
    >
      <div className="-mx-1 -my-1 min-h-0 overflow-hidden px-1 py-1">{children}</div>
    </div>
  );
}
