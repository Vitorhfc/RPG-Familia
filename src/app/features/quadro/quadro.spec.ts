import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { criarRpgFake, NPC_1, PISTA_1 } from '../../../testing/rpg-fake';
import type { RpgFake } from '../../../testing/rpg-fake';
import type { FixacaoDto } from '../../core/supabase.dto';
import { Quadro } from './quadro';

const CARDS: FixacaoDto[] = [
  {
    fixacao_id: 'f1',
    tipo: 'pista',
    x: 24,
    y: 24,
    personagem_id: 'p1',
    quem_fixou: 'Hacker',
    conteudo: PISTA_1,
  },
  {
    fixacao_id: 'f2',
    tipo: 'npc',
    x: 316,
    y: 232,
    personagem_id: 'p1',
    quem_fixou: 'Legista',
    conteudo: { ...NPC_1, nota: '' },
  },
];

function evento(clientX: number, clientY: number): PointerEvent {
  return { pointerId: 1, button: 0, pointerType: 'mouse', clientX, clientY } as unknown as PointerEvent;
}

describe('Quadro da mesa', () => {
  let rpg: RpgFake;

  beforeEach(() => {
    rpg = criarRpgFake({ quadro: CARDS });
    TestBed.configureTestingModule({
      imports: [Quadro],
      providers: [...rpg.provedores, provideRouter([])],
    });
  });

  async function abrir(): Promise<ReturnType<typeof TestBed.createComponent<Quadro>>> {
    const fixture = TestBed.createComponent(Quadro);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('mostra cada card fixado com o conteúdo e quem fixou', async () => {
    const fixture = await abrir();
    const cards = fixture.nativeElement.querySelectorAll('.card');
    expect(cards.length).toBe(2);
    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain(PISTA_1.titulo);
    expect(texto).toContain(NPC_1.nome);
    expect(texto).toContain('fixado por Hacker');
    expect(texto).toContain('fixado por Legista');
  });

  it('regra de ouro: o quadro não revela nível nenhum', async () => {
    const fixture = await abrir();
    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(/n[ií]vel\s*\d/i.test(texto)).toBe(false);
  });

  it('coloca o card na posição salva pelo banco', async () => {
    const fixture = await abrir();
    const cards = fixture.nativeElement.querySelectorAll('.card') as NodeListOf<HTMLElement>;
    expect(cards[0].style.transform).toContain('24px, 24px');
    expect(cards[1].style.transform).toContain('316px, 232px');
  });

  it('arrastar um card grava a nova posição', async () => {
    const fixture = await abrir();
    const instancia = fixture.componentInstance;
    const area = fixture.nativeElement.querySelector('.quadro__area') as HTMLElement;
    spyOn(area, 'setPointerCapture');
    spyOn(area, 'releasePointerCapture');

    instancia.aoSegurar(evento(100, 100), CARDS[0]);
    instancia.aoMover(evento(150, 100));
    expect(instancia.arrastando()?.moveu).toBeTrue();

    await instancia.aoSoltar(evento(150, 100));

    const movida = rpg.chamadas.rpc.find(([nome]) => nome === 'mover_fixacao');
    expect(movida).withContext('a posição precisa ir para o banco').toBeTruthy();
    expect(movida?.[1]['p_fixacao']).toBe('f1');
    expect(movida?.[1]['p_x']).toBe(74);
    expect(instancia.quadro()[0].x).toBe(74);
  });

  it('um toque simples abre a pista grande, sem arrastar', async () => {
    const fixture = await abrir();
    const instancia = fixture.componentInstance;
    const area = fixture.nativeElement.querySelector('.quadro__area') as HTMLElement;
    spyOn(area, 'setPointerCapture');
    spyOn(area, 'releasePointerCapture');

    instancia.aoSegurar(evento(100, 100), CARDS[0]);
    await instancia.aoSoltar(evento(101, 101));
    instancia.aoClicarCard(CARDS[0]);
    fixture.detectChanges();

    expect(instancia.pistaAberta()?.titulo).toBe(PISTA_1.titulo);
    expect(rpg.chamadas.rpc.some(([nome]) => nome === 'mover_fixacao')).toBeFalse();
  });
});
