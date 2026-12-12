import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { mestreGuard } from '../../core/mestre.guard';
import { SessaoService } from '../../core/sessao.service';
import { SENHA_TESTE, criarRpgFake, type RpgFake } from '../../../testing/rpg-fake';
import { routes } from '../../app.routes';
import { JOGADOR_ROUTES } from '../jogador/jogador.routes';
import { QUADRO_ROUTES } from '../quadro/quadro.routes';
import { MestreStore } from './mestre.store';
import { MESTRE_ROUTES } from './mestre.routes';
import { Painel } from './painel';

describe('Casca do painel do mestre', () => {
  let rpg: RpgFake;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    rpg = criarRpgFake();
    TestBed.configureTestingModule({
      imports: [Painel],
      providers: [...rpg.provedores, provideRouter([])],
    });
    await TestBed.inject(SessaoService).entrarComoMestre(SENHA_TESTE);
    await TestBed.inject(MestreStore).carregar();
  });

  async function abrir() {
    const fixture = TestBed.createComponent(Painel);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('mostra o caso que está na mesa e as sete abas do mestre', async () => {
    const el = (await abrir()).nativeElement as HTMLElement;

    expect(el.textContent).toContain('Caso Áurelia');
    const abas = [...el.querySelectorAll('.abas-mestre a')].map((a) => (a.textContent ?? '').trim());
    expect(abas).toEqual(['Liberação', 'Calculadora', 'Jogadores', 'NPCs', 'Sessões', 'Configurações', 'Regras']);
  });

  it('a escolha de sessão é uma porta só do mestre', () => {
    const abasMestre = MESTRE_ROUTES.flatMap((r) => (r.children ?? []).map((c) => c.path ?? ''));
    expect(abasMestre).toContain('sessoes');
    expect(routes.find((r) => r.path === 'mestre')?.canActivate).toContain(mestreGuard);

    const telasDeFora = [...JOGADOR_ROUTES, ...QUADRO_ROUTES].flatMap((r) => [
      r.path ?? '',
      ...(r.children ?? []).map((c) => c.path ?? ''),
    ]);
    expect(telasDeFora).withContext('jogador e quadro não escolhem caso').not.toContain('sessoes');
  });
});
