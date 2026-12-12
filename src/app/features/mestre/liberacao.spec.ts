import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SessaoService } from '../../core/sessao.service';
import { PISTA_1, PISTA_2, SENHA_TESTE, criarRpgFake, type RpgFake } from '../../../testing/rpg-fake';
import { Liberacao } from './liberacao';
import { MestreStore } from './mestre.store';

function chamadaDe(rpg: RpgFake, nome: string): Record<string, unknown> | undefined {
  return rpg.chamadas.rpc.find(([n]) => n === nome)?.[1];
}

function botaoLiberar(el: HTMLElement): HTMLButtonElement {
  return [...el.querySelectorAll('button')].find((b) => (b.textContent ?? '').includes('Liberar para')) as HTMLButtonElement;
}

describe('Painel de liberação', () => {
  let rpg: RpgFake;
  let store: MestreStore;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    rpg = criarRpgFake();
    TestBed.configureTestingModule({
      imports: [Liberacao],
      providers: [...rpg.provedores, provideRouter([])],
    });
    await TestBed.inject(SessaoService).entrarComoMestre(SENHA_TESTE);
    store = TestBed.inject(MestreStore);
    await store.carregar();
  });

  async function abrir() {
    const fixture = TestBed.createComponent(Liberacao);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('mostra um botão por nível que existe na pista e a prévia só para o mestre', async () => {
    const fixture = await abrir();
    const c = fixture.componentInstance;
    c.escolherPista(PISTA_1.id);
    fixture.detectChanges();

    const niveis = [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.nivel')];
    expect(niveis).toHaveSize(3);

    niveis[1].click();
    fixture.detectChanges();
    const previa = fixture.nativeElement.querySelector('.previa') as HTMLElement;
    expect(previa.textContent).toContain('O cabeçalho sobreviveu no backup.');
  });

  it('liberar para todos manda a pista, o nível e a senha do mestre', async () => {
    const fixture = await abrir();
    const c = fixture.componentInstance;
    c.escolherPista(PISTA_1.id);
    c.nivel.set(2);
    fixture.detectChanges();

    botaoLiberar(fixture.nativeElement as HTMLElement).click();
    await fixture.whenStable();

    const args = chamadaDe(rpg, 'liberar_pista');
    expect(args).withContext('a liberação tem que passar pelo banco').toBeTruthy();
    expect(args?.['p_senha']).toBe(SENHA_TESTE);
    expect(args?.['p_pista']).toBe(PISTA_1.id);
    expect(args?.['p_nivel']).toBe(2);
    expect(args?.['p_personagens']).toBeNull();
    expect(args?.['p_origem']).toBe('manual');
    expect(store.aviso()).toContain('entregue');
  });

  it('escolher detetives manda só os escolhidos', async () => {
    const fixture = await abrir();
    const c = fixture.componentInstance;
    c.paraTodos.set(false);
    c.alternarPersonagem('p2');
    c.escolherPista(PISTA_1.id);
    c.nivel.set(3);
    fixture.detectChanges();

    botaoLiberar(fixture.nativeElement as HTMLElement).click();
    await fixture.whenStable();

    expect(chamadaDe(rpg, 'liberar_pista')?.['p_personagens']).toEqual(['p2']);
    expect(c.selecionados().size).withContext('o formulário limpa depois de entregar').toBe(0);
  });

  it('pista global trava o público na mesa inteira e escolha o único nível', async () => {
    const fixture = await abrir();
    const c = fixture.componentInstance;
    c.escolherPista(PISTA_2.id);
    fixture.detectChanges();

    expect(c.publica()).toBe(true);
    expect(c.nivel()).toBe(1);
    expect(c.podeLiberar()).toBe(true);
    const caixa = fixture.nativeElement.querySelector('.bloco input[type="checkbox"]') as HTMLInputElement;
    expect(caixa.disabled).toBe(true);

    botaoLiberar(fixture.nativeElement as HTMLElement).click();
    await fixture.whenStable();
    expect(chamadaDe(rpg, 'liberar_pista')?.['p_personagens']).toBeNull();
  });

  it('o d20 anotado na mesa vai junto para o histórico', async () => {
    const fixture = await abrir();
    const c = fixture.componentInstance;
    c.escolherPista(PISTA_1.id);
    c.nivel.set(1);
    c.d20.set('17');
    fixture.detectChanges();

    botaoLiberar(fixture.nativeElement as HTMLElement).click();
    await fixture.whenStable();

    expect(chamadaDe(rpg, 'liberar_pista')?.['p_d20']).toBe(17);
  });

  it('um d20 fora de 1-20 é ignorado, não enviado', async () => {
    const fixture = await abrir();
    const c = fixture.componentInstance;
    c.escolherPista(PISTA_1.id);
    c.nivel.set(1);
    c.d20.set('30');
    fixture.detectChanges();

    botaoLiberar(fixture.nativeElement as HTMLElement).click();
    await fixture.whenStable();

    expect(chamadaDe(rpg, 'liberar_pista')?.['p_d20']).toBeNull();
  });

  it('recebe a proposta da calculadora já preenchida', async () => {
    store.propor({ pistaId: PISTA_1.id, nivel: 3, d20: 15, personagens: ['p1'] });
    const fixture = await abrir();
    const c = fixture.componentInstance;

    expect(c.pistaId()).toBe(PISTA_1.id);
    expect(c.nivel()).toBe(3);
    expect(c.d20()).toBe('15');
    expect(c.paraTodos()).toBe(false);
    expect(store.proposta()).withContext('a proposta é consumida uma vez').toBeNull();

    botaoLiberar(fixture.nativeElement as HTMLElement).click();
    await fixture.whenStable();
    expect(chamadaDe(rpg, 'liberar_pista')?.['p_nivel']).toBe(3);
  });
});
