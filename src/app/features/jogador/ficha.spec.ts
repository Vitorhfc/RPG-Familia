import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SessaoService } from '../../core/sessao.service';
import { criarRpgFake, PERSONAGEM_1, PISTA_1, PISTA_2 } from '../../../testing/rpg-fake';
import type { RpgFake } from '../../../testing/rpg-fake';
import { Ficha } from './ficha';

function abrirCard(el: HTMLElement, titulo: string): void {
  const card = [...el.querySelectorAll('.cartao--acao')].find((c) => (c.textContent ?? '').includes(titulo));
  if (!card) {
    throw new Error(`A tela não mostra o card "${titulo}".`);
  }
  (card as HTMLElement).click();
}

async function abrir(fixture: { componentInstance: Ficha; detectChanges: () => void; whenStable: () => Promise<void> }): Promise<void> {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('Pasta do detetive', () => {
  let rpg: RpgFake;

  beforeEach(() => {
    localStorage.clear();
    rpg = criarRpgFake();
    TestBed.configureTestingModule({
      imports: [Ficha],
      providers: [...rpg.provedores, provideRouter([])],
    });
    TestBed.inject(SessaoService).escolherPersonagem(PERSONAGEM_1.id, PERSONAGEM_1.titulo);
  });

  it('lista só as pistas liberadas, com o caso na mesa no cabeçalho', async () => {
    const fixture = TestBed.createComponent(Ficha);
    await abrir(fixture);

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain(PISTA_1.titulo);
    expect(texto).toContain(PISTA_2.titulo);
    expect(texto).toContain('Caso Áurelia');
    expect(texto).toContain('Hacker');
  });

  it('regra de ouro: nenhum número de nível aparece na tela do jogador', async () => {
    const fixture = TestBed.createComponent(Ficha);
    await abrir(fixture);

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(/n[ií]vel\s*\d/i.test(texto)).toBe(false);
    expect(texto.toLowerCase()).not.toContain('parcial');
    expect(texto.toLowerCase()).not.toContain('desbloquear');
  });

  it('abre a pista grande com texto, NPCs citados e anotações', async () => {
    const fixture = TestBed.createComponent(Ficha);
    await abrir(fixture);
    abrirCard(fixture.nativeElement as HTMLElement, PISTA_1.titulo);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const modal = document.body.querySelector('app-modal');
    expect(modal).withContext('o modal da pista deve abrir').toBeTruthy();
    const texto = (modal?.textContent ?? '').toLowerCase();
    expect(texto).toContain('cabeçalho sobreviveu');
    expect(texto).toContain('íris camargo');
    expect(texto).toContain('anotações da equipe');
  });

  it('mostra o anexo da pista no modal, sem dizer o nível', async () => {
    const fixture = TestBed.createComponent(Ficha);
    await abrir(fixture);
    abrirCard(fixture.nativeElement as HTMLElement, 'Carta de contratação');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const modal = document.body.querySelector('app-modal');
    const texto = (modal?.textContent ?? '').toLowerCase();
    expect(texto).toContain('digital do envelope');
    expect(texto).toContain('comunicado da agência');
    expect(/n[ií]vel\s*\d/i.test(texto)).toBe(false);
  });

  it('fixa no quadro pela tecla do card e o contador sobe', async () => {
    rpg.fixacoes.push({ id: 'f2', personagem_id: PERSONAGEM_1.id, tipo: 'pista', ref_id: 't2', x: 24, y: 24 });
    const fixture = TestBed.createComponent(Ficha);
    await abrir(fixture);
    expect(fixture.componentInstance.totalFixado()).toBe(1);

    const botao = fixture.nativeElement.querySelector('app-botao-fixar button') as HTMLButtonElement;
    botao.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const chamada = rpg.chamadas.rpc.find(([nome]) => nome === 'fixar');
    expect(chamada).withContext('o clique deve falar com o banco').toBeTruthy();
    expect(chamada?.[1]['p_ref_id']).toBe(PISTA_1.id);
    expect(fixture.componentInstance.totalFixado()).toBe(2);
  });
});
