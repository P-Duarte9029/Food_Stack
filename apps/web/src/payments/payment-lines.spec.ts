import { describe, expect, it } from 'vitest';
import {
  addLine,
  checkPayments,
  firstLine,
  removeLine,
  setLineAmount,
  setLineMethod,
  type PaymentLine,
} from './payment-lines';

const line = (id: string, method: PaymentLine['method'], amount: string): PaymentLine => ({ id, method, amount });

describe('firstLine', () => {
  it('nasce com o valor da conta e sem forma escolhida', () => {
    expect(firstLine('a', 2400)).toEqual({ id: 'a', method: null, amount: '24,00' });
  });

  it('conta zerada nasce sem valor', () => {
    expect(firstLine('a', 0).amount).toBe('');
  });
});

describe('checkPayments', () => {
  it('uma forma com o valor exato fecha a conta', () => {
    const result = checkPayments(2400, [line('a', 'pix', '24,00')]);
    expect(result).toEqual({
      payments: [{ method: 'pix', amountCents: 2400 }],
      differenceCents: 0,
      problem: null,
      valid: true,
    });
  });

  it('divide a conta em mais de uma forma', () => {
    const result = checkPayments(2400, [line('a', 'pix', '14'), line('b', 'cash', '10,00')]);
    expect(result.valid).toBe(true);
    expect(result.payments).toEqual([
      { method: 'pix', amountCents: 1400 },
      { method: 'cash', amountCents: 1000 },
    ]);
  });

  it('sem forma escolhida, não confirma e não devolve pagamentos', () => {
    const result = checkPayments(2400, [line('a', null, '24,00')]);
    expect(result).toMatchObject({ valid: false, problem: 'Escolha a forma de pagamento.', payments: [] });
  });

  it('valor vazio, inválido ou zero pede o valor', () => {
    for (const amount of ['', 'abc', '0', '0,00', '-5']) {
      expect(checkPayments(2400, [line('a', 'pix', amount)]).problem).toBe('Informe o valor de cada forma.');
    }
  });

  it('falta valor: mostra quanto falta', () => {
    const result = checkPayments(2400, [line('a', 'pix', '20,00')]);
    expect(result).toMatchObject({ valid: false, differenceCents: 400, problem: expect.stringMatching(/^Falta R\$\s4,00 para fechar a conta\.$/) });
  });

  it('passou do valor: mostra quanto passou', () => {
    const result = checkPayments(2400, [line('a', 'cash', '30,00')]);
    expect(result).toMatchObject({ valid: false, differenceCents: -600, problem: expect.stringMatching(/^Passou R\$\s6,00 do valor da conta\.$/) });
  });

  it('aceita centavos com vírgula ou ponto', () => {
    expect(checkPayments(1250, [line('a', 'pix', '12.5')]).valid).toBe(true);
    expect(checkPayments(1250, [line('a', 'pix', '12,50')]).valid).toBe(true);
  });

  it('conta de R$ 0 não pede pagamento', () => {
    expect(checkPayments(0, [line('a', null, '')])).toEqual({
      payments: [],
      differenceCents: 0,
      problem: null,
      valid: true,
    });
  });

  it('mais linhas que o limite não confirma', () => {
    const lines = Array.from({ length: 6 }, (_, index) => line(String(index), 'pix', '4,00'));
    expect(checkPayments(2400, lines).problem).toBe('Divida em no máximo 5 formas.');
  });
});

describe('edição das linhas', () => {
  it('adicionar já preenche com o que falta pagar', () => {
    const lines = addLine([line('a', 'pix', '14,00')], 2400, 'b');
    expect(lines).toEqual([line('a', 'pix', '14,00'), line('b', null, '10,00')]);
  });

  it('adicionar com a conta já coberta deixa a nova linha sem valor', () => {
    expect(addLine([line('a', 'pix', '24,00')], 2400, 'b')[1]).toEqual(line('b', null, ''));
  });

  it('não passa do limite de linhas', () => {
    const lines = Array.from({ length: 5 }, (_, index) => line(String(index), 'pix', '1,00'));
    expect(addLine(lines, 2400, 'x')).toHaveLength(5);
  });

  it('remove uma linha, mas mantém ao menos uma', () => {
    const two = [line('a', 'pix', '14,00'), line('b', 'cash', '10,00')];
    expect(removeLine(two, 'b')).toEqual([line('a', 'pix', '14,00')]);
    expect(removeLine([line('a', 'pix', '24,00')], 'a')).toEqual([line('a', 'pix', '24,00')]);
  });

  it('altera forma e valor só da linha pedida', () => {
    const two = [line('a', null, '14,00'), line('b', null, '10,00')];
    expect(setLineMethod(two, 'b', 'cash')[1]?.method).toBe('cash');
    expect(setLineMethod(two, 'b', 'cash')[0]?.method).toBeNull();
    expect(setLineAmount(two, 'a', '5')[0]?.amount).toBe('5');
    expect(setLineAmount(two, 'a', '5')[1]?.amount).toBe('10,00');
  });
});
