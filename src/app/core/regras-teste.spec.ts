import { DadoInvalidoError, ajustarAoExistente, bonusDoAjudante, resolverTeste } from './regras-teste';

const PISTA_4 = { niveisExistentes: [1, 2, 3, 4] };
const SEM_AJUDA = { dadoAjudante: null };

describe('resolverTeste - faixa de especialista', () => {
  const casos: [number, number][] = [
    [1, 1],
    [5, 1],
    [6, 2],
    [10, 2],
    [11, 3],
    [15, 3],
    [16, 4],
    [20, 4],
  ];
  for (const [dado, nivel] of casos) {
    it(`d20 ${dado} sem ajuda vira nível ${nivel}`, () => {
      const r = resolverTeste({ dadoTestador: dado, testadorEspecialista: true, ...SEM_AJUDA, ...PISTA_4 });
      expect(r.total).toBe(dado);
      expect(r.bônus).toBe(0);
      expect(r.faixa).toBe('especialista');
      expect(r.nivelSugerido).toBe(nivel);
    });
  }

  it('total acima de 20 continua nível 4', () => {
    const r = resolverTeste({
      dadoTestador: 18,
      testadorEspecialista: true,
      dadoAjudante: 19,
      ajudanteEspecialista: false,
      ...PISTA_4,
    });
    expect(r.total).toBe(22);
    expect(r.nivelBruto).toBe(4);
    expect(r.nivelSugerido).toBe(4);
  });
});

describe('resolverTeste - não especialista sozinho', () => {
  const casos: [number, number][] = [
    [1, 1],
    [7, 1],
    [8, 2],
    [14, 2],
    [15, 3],
    [20, 3],
  ];
  for (const [dado, nivel] of casos) {
    it(`d20 ${dado} vira nível ${nivel} e nunca 4`, () => {
      const r = resolverTeste({ dadoTestador: dado, testadorEspecialista: false, ...SEM_AJUDA, ...PISTA_4 });
      expect(r.faixa).toBe('nao_especialista');
      expect(r.nivelSugerido).toBe(nivel);
      expect(r.nivelSugerido).toBeLessThan(4);
    });
  }
});

describe('resolverTeste - não especialista ajudado por especialista', () => {
  it('entra na faixa de especialista e pode chegar ao 4', () => {
    const r = resolverTeste({
      dadoTestador: 10,
      testadorEspecialista: false,
      dadoAjudante: 20,
      ajudanteEspecialista: true,
      ...PISTA_4,
    });
    expect(r.bônus).toBe(8);
    expect(r.total).toBe(18);
    expect(r.faixa).toBe('especialista');
    expect(r.nivelSugerido).toBe(4);
  });

  it('com bônus pequeno cai na faixa de especialista normal', () => {
    const r = resolverTeste({
      dadoTestador: 8,
      testadorEspecialista: false,
      dadoAjudante: 1,
      ajudanteEspecialista: true,
      ...PISTA_4,
    });
    expect(r.bônus).toBe(2);
    expect(r.total).toBe(10);
    expect(r.nivelSugerido).toBe(2);
  });

  it('ajuda de especialista leva ao nível 4 a partir de 16 somados', () => {
    const r = resolverTeste({
      dadoTestador: 15,
      testadorEspecialista: false,
      dadoAjudante: 16,
      ajudanteEspecialista: true,
      ...PISTA_4,
    });
    expect(r.total).toBe(23);
    expect(r.nivelSugerido).toBe(4);
  });
});

describe('resolverTeste - não especialista ajudado por não especialista', () => {
  it('usa a faixa de não especialista', () => {
    const r = resolverTeste({
      dadoTestador: 15,
      testadorEspecialista: false,
      dadoAjudante: 3,
      ajudanteEspecialista: false,
      ...PISTA_4,
    });
    expect(r.bônus).toBe(1);
    expect(r.total).toBe(16);
    expect(r.faixa).toBe('nao_especialista');
    expect(r.nivelSugerido).toBe(3);
  });

  it('total exatamente 20 não libera o 4', () => {
    const r = resolverTeste({
      dadoTestador: 16,
      testadorEspecialista: false,
      dadoAjudante: 18,
      ajudanteEspecialista: false,
      ...PISTA_4,
    });
    expect(r.total).toBe(20);
    expect(r.nivelSugerido).toBe(3);
  });

  it('total acima de 20 libera o 4', () => {
    const r = resolverTeste({
      dadoTestador: 17,
      testadorEspecialista: false,
      dadoAjudante: 18,
      ajudanteEspecialista: false,
      ...PISTA_4,
    });
    expect(r.total).toBe(21);
    expect(r.nivelSugerido).toBe(4);
  });
});

describe('bonusDoAjudante', () => {
  const normais: [number, number][] = [
    [1, 1],
    [5, 1],
    [6, 2],
    [10, 2],
    [11, 3],
    [15, 3],
    [16, 4],
    [20, 4],
  ];
  for (const [dado, bonus] of normais) {
    it(`d20 ${dado} dá +${bonus}`, () => {
      expect(bonusDoAjudante(dado, false)).toBe(bonus);
    });
  }

  const dobrados: [number, number][] = [
    [5, 2],
    [6, 4],
    [15, 6],
    [20, 8],
  ];
  for (const [dado, bonus] of dobrados) {
    it(`especialista dobra: d20 ${dado} dá +${bonus}`, () => {
      expect(bonusDoAjudante(dado, true)).toBe(bonus);
    });
  }
});

describe('ajustarAoExistente', () => {
  it('mantém quando o nível existe', () => {
    expect(ajustarAoExistente(3, [1, 2, 3, 4])).toBe(3);
  });

  it('reduz ao maior nível existente quando o calculado não existe', () => {
    expect(ajustarAoExistente(4, [1, 2, 3])).toBe(3);
  });

  it('sobe ao menor nível disponível quando a pista não tem nada mais raso', () => {
    expect(ajustarAoExistente(1, [2, 3])).toBe(2);
  });

  it('recusa pista sem níveis cadastrados', () => {
    expect(() => ajustarAoExistente(2, [])).toThrowError(/nenhum nível/);
  });
});

describe('entradas inválidas', () => {
  const ruins: unknown[] = [0, 21, -3, 3.5, NaN, undefined];
  for (const valor of ruins) {
    it(`d20 ${String(valor)} é recusado`, () => {
      expect(() =>
        resolverTeste({
          dadoTestador: valor as number,
          testadorEspecialista: true,
          ...SEM_AJUDA,
          ...PISTA_4,
        }),
      ).toThrowError(DadoInvalidoError);
    });
  }

  it('dado do ajudante também é validado', () => {
    expect(() =>
      resolverTeste({
        dadoTestador: 10,
        testadorEspecialista: false,
        dadoAjudante: 25,
        ajudanteEspecialista: false,
        ...PISTA_4,
      }),
    ).toThrowError(DadoInvalidoError);
  });
});

describe('passo a passo', () => {
  it('explica faixa, bônus, total e nível', () => {
    const r = resolverTeste({
      dadoTestador: 12,
      testadorEspecialista: false,
      dadoAjudante: 14,
      ajudanteEspecialista: true,
      niveisExistentes: [1, 2, 3],
    });
    const texto = r.passos.join('\n');
    expect(texto).toContain('Ajudante é especialista na área');
    expect(texto).toContain('Total: 12 + 6 = 18');
    expect(texto).toContain('Nível indicado: 4');
    expect(texto).toContain('sugerido 3');
  });
});
