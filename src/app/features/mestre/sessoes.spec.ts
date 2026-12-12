import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SessaoService } from '../../core/sessao.service';
import { SESSAO_NOVA, SENHA_TESTE, criarRpgFake, type RpgFake } from '../../../testing/rpg-fake';
import { Ficha } from '../jogador/ficha';
import { MestreStore } from './mestre.store';
import { Sessoes } from './sessoes';

async function abrir(fixture: { detectChanges: () => void; whenStable: () => Promise<void> }): Promise<void> {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

function botaoDaMesa(el: HTMLElement): HTMLButtonElement {
  const card = [...el.querySelectorAll('.sessao')].find((c) => !c.classList.contains('sessao--ativa'));
  return card?.querySelector('button') as HTMLButtonElement;
}

describe('Sessões do mestre', () => {
  let rpg: RpgFake;
  let store: MestreStore;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    rpg = criarRpgFake();
    TestBed.configureTestingModule({
      imports: [Sessoes, Ficha],
      providers: [...rpg.provedores, provideRouter([])],
    });
    await TestBed.inject(SessaoService).entrarComoMestre(SENHA_TESTE);
    store = TestBed.inject(MestreStore);
    spyOn(window, 'confirm').and.returnValue(true);
  });

  async function criarSessoes() {
    await store.carregar();
    const fixture = TestBed.createComponent(Sessoes);
    await abrir(fixture);
    return fixture;
  }

  it('lista os casos guardados e marca qual está na mesa', async () => {
    const fixture = await criarSessoes();
    const el = fixture.nativeElement as HTMLElement;

    const texto = el.textContent ?? '';
    expect(texto).toContain('Caso Áurelia');
    expect(texto).toContain('Caso Cais');
    expect(el.querySelectorAll('.sessao--ativa')).toHaveSize(1);
    expect(texto).toContain('É este que jogadores e quadro estão vendo agora.');
  });

  it('colocar outro caso na mesa chama a RPC com a senha do mestre', async () => {
    const fixture = await criarSessoes();
    botaoDaMesa(fixture.nativeElement as HTMLElement).click();
    await fixture.whenStable();
    fixture.detectChanges();

    const chamada = rpg.chamadas.rpc.find(([nome]) => nome === 'set_sessao_ativa');
    expect(chamada).withContext('a troca tem que passar pelo banco').toBeTruthy();
    expect(chamada?.[1]['p_sessao']).toBe(SESSAO_NOVA.id);
    expect(chamada?.[1]['p_senha']).toBe(SENHA_TESTE);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.sessao--ativa')).toHaveSize(1);
    expect(el.querySelector('.sessao--ativa')?.textContent).toContain('Caso Cais');
    expect(store.aviso()).toContain('Caso Cais');
  });

  it('cancelar a confirmação não troca nada', async () => {
    (window.confirm as jasmine.Spy).and.returnValue(false);
    const fixture = await criarSessoes();
    botaoDaMesa(fixture.nativeElement as HTMLElement).click();
    await fixture.whenStable();

    expect(rpg.chamadas.rpc.some(([nome]) => nome === 'set_sessao_ativa')).toBe(false);
    expect(store.catalogo()?.sessao_nome).toBe('Caso Áurelia');
  });

  it('regra de ouro: a tela do mestre é a única que fala em caso ativo para o jogador', async () => {
    const sessoes = await criarSessoes();
    botaoDaMesa(sessoes.nativeElement as HTMLElement).click();
    await sessoes.whenStable();

    TestBed.inject(SessaoService).escolherPersonagem('p1', 'Hacker');
    const ficha = TestBed.createComponent(Ficha);
    await abrir(ficha);

    const texto = (ficha.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Caso Cais');
    expect(texto).not.toContain('Caso Áurelia');
    expect(/n[ií]vel\s*\d/i.test(texto)).toBe(false);
  });
});
