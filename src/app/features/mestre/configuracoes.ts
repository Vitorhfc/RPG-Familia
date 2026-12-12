import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ErroApi } from '../../core/erros';
import { DadosService } from '../../core/dados.service';
import { SessaoService } from '../../core/sessao.service';
import type { EstadoDto } from '../../core/supabase.dto';
import { MestreStore } from './mestre.store';

/** Configurações da mesa: vez, limites de fixação, limpar quadro, reset e senha. */
@Component({
  selector: 'app-mestre-configuracoes',
  imports: [FormsModule],
  templateUrl: './configuracoes.html',
  styles: `
    :host {
      display: grid;
      gap: var(--fresta);
    }
    .bloco__titulo {
      font-size: var(--texto-menor);
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--cor-destaque);
      margin: 0 0 10px;
    }
    .fileira {
      display: flex;
      gap: 8px;
      align-items: end;
      flex-wrap: wrap;
    }
    .fileira .campo {
      flex: 1 1 180px;
    }
    .limites {
      display: grid;
      gap: 8px;
      margin-top: 12px;
    }
    .limite {
      display: grid;
      grid-template-columns: 1fr 110px auto;
      gap: 8px;
      align-items: center;
    }
    .limite input {
      font: inherit;
      font-size: var(--texto-menor);
      color: var(--cor-texto);
      background: var(--cor-fundo-suave);
      border: 1px solid var(--cor-borda);
      border-radius: var(--raio-suave);
      padding: 6px 8px;
      min-height: 36px;
    }
    .perigo {
      border-color: var(--cor-perigo);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Configuracoes implements OnInit {
  private readonly dados = inject(DadosService);
  private readonly sessao = inject(SessaoService);
  readonly store = inject(MestreStore);

  readonly estado = signal<EstadoDto | null>(null);
  readonly limitePadrao = signal<string>('3');
  readonly limitePorPersonagem = signal<Record<string, string>>({});
  readonly novaSenha = signal('');
  readonly confirmacaoSenha = signal('');
  readonly textoReset = signal('');
  readonly erro = signal<string | null>(null);
  readonly aviso = signal<string | null>(null);

  readonly personagens = computed(() => this.store.catalogo()?.personagens ?? []);
  readonly liberacoesDoCasoAtivo = computed(
    () => this.store.catalogo()?.sessoes.find((s) => s.ativa)?.liberacoes ?? 0,
  );
  readonly emAndamento = computed(() => this.liberacoesDoCasoAtivo() > 0);

  async ngOnInit(): Promise<void> {
    if (!this.store.catalogo()) {
      await this.store.carregar();
    }
    await this.carregarEstado();
    this.limitePadrao.set(String(this.estado()?.limite_fixacoes_padrao ?? 3));
  }

  private async carregarEstado(): Promise<void> {
    try {
      const estado = await this.dados.estado();
      this.estado.set(estado);
      this.limitePadrao.set(String(estado.limite_fixacoes_padrao));
      const limites: Record<string, string> = {};
      for (const p of this.personagens()) {
        limites[p.id] = p.limite_fixacoes === null ? '' : String(p.limite_fixacoes);
      }
      this.limitePorPersonagem.set(limites);
      this.erro.set(null);
    } catch (e) {
      this.erro.set(e instanceof ErroApi ? e.message : 'Não foi possível ler as configurações.');
    }
  }

  private async roda(acao: () => Promise<unknown>, sucesso: string): Promise<boolean> {
    this.erro.set(null);
    this.aviso.set(null);
    try {
      await acao();
      this.aviso.set(sucesso);
      await Promise.all([this.carregarEstado(), this.store.carregar()]);
      return true;
    } catch (e) {
      this.erro.set(e instanceof ErroApi ? e.message : 'A ação não aconteceu.');
      return false;
    }
  }

  async definirVez(id: string): Promise<void> {
    await this.roda(
      () => this.dados.setVezDe(this.store.senha, id || null),
      id ? 'Vez marcada no quadro.' : 'Marcação de vez limpa.',
    );
  }

  async salvarLimitePadrao(): Promise<void> {
    const valor = Number.parseInt(this.limitePadrao(), 10);
    if (!Number.isInteger(valor) || valor < 0 || valor > 20) {
      this.erro.set('O limite padrão precisa ser um número entre 0 e 20.');
      return;
    }
    await this.roda(
      () => this.dados.setLimitePadrao(this.store.senha, valor),
      `Limite padrão: ${valor} fixação(ões).`,
    );
  }

  limiteDe(id: string): string {
    return this.limitePorPersonagem()[id] ?? '';
  }

  alterarLimite(id: string, valor: string): void {
    this.limitePorPersonagem.update((limites) => ({ ...limites, [id]: valor }));
  }

  async salvarLimite(id: string): Promise<void> {
    const bruto = this.limiteDe(id).trim();
    if (bruto === '') {
      await this.roda(
        () => this.dados.setLimitePorPersonagem(this.store.senha, id, null),
        'Detetive voltou a usar o limite padrão.',
      );
      return;
    }
    const valor = Number.parseInt(bruto, 10);
    if (!Number.isInteger(valor) || valor < 0 || valor > 20) {
      this.erro.set('Os limites vão de 0 a 20 (ou deixe vazio para usar o padrão).');
      return;
    }
    await this.roda(
      () => this.dados.setLimitePorPersonagem(this.store.senha, id, valor),
      `Limite deste detetive: ${valor}.`,
    );
  }

  async limparQuadro(): Promise<void> {
    if (!confirm('Tirar todos os cards do quadro? As pistas e liberações continuam.')) {
      return;
    }
    await this.roda(() => this.dados.limparQuadro(this.store.senha), 'O quadro foi esvaziado.');
  }

  async resetar(): Promise<void> {
    if (this.textoReset().trim().toUpperCase() !== 'RESETAR') {
      this.erro.set('Digite RESETAR para apagar a partida deste caso.');
      return;
    }
    if (!confirm('Isto apaga liberações, fixações e anotações do caso ativo. Não dá para desfazer.')) {
      return;
    }
    const ok = await this.roda(
      () => this.dados.resetarJogo(this.store.senha),
      'Partida zerada. O caso continua na mesa, sem conteúdo liberado.',
    );
    if (ok) {
      this.textoReset.set('');
    }
  }

  async trocarSenha(): Promise<void> {
    const nova = this.novaSenha();
    if (nova.length < 4) {
      this.erro.set('A nova senha precisa ter ao menos 4 caracteres.');
      return;
    }
    if (nova !== this.confirmacaoSenha()) {
      this.erro.set('As duas senhas não são iguais.');
      return;
    }
    this.erro.set(null);
    this.aviso.set(null);
    try {
      await this.dados.trocarSenha(this.store.senha, nova);
      // A senha antiga para de valer no mesmo instante: guarda a nova antes de recarregar.
      this.sessao.atualizarSenhaMestre(nova);
      await Promise.all([this.carregarEstado(), this.store.carregar()]);
      this.aviso.set('Senha do mestre trocada. Nas próximas abas, entre com a nova.');
      this.novaSenha.set('');
      this.confirmacaoSenha.set('');
    } catch (e) {
      this.erro.set(e instanceof ErroApi ? e.message : 'A senha não mudou.');
    }
  }
}
