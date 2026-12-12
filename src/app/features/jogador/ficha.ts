import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { ErroApi } from '../../core/erros';
import { DadosService } from '../../core/dados.service';
import { RealtimeService } from '../../core/realtime.service';
import { SessaoService } from '../../core/sessao.service';
import { SupabaseService } from '../../core/supabase.service';
import type {
  EstadoDto,
  LinhaFixacao,
  MinhaPistaDto,
  NpcDetalheDto,
  NpcEncontradoDto,
  PersonagemDto,
  PistaPublicaDto,
} from '../../core/supabase.dto';
import { ConteudoNpcComponent } from '../../shared/conteudo-npc';
import { ConteudoPistaComponent } from '../../shared/conteudo-pista';
import { BotaoFixar } from '../../shared/botao-fixar';
import { Modal } from '../../shared/modal';

type Aba = 'pistas' | 'npcs';

/** Pasta do detetive: quem ele é, o que recebeu e o que está fixado no quadro. */
@Component({
  selector: 'app-ficha',
  imports: [Modal, ConteudoPistaComponent, ConteudoNpcComponent, BotaoFixar],
  templateUrl: './ficha.html',
  styleUrl: './ficha.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Ficha implements OnInit, OnDestroy {
  private readonly dados = inject(DadosService);
  private readonly realtime = inject(RealtimeService);
  private readonly sessao = inject(SessaoService);
  private readonly supabase = inject(SupabaseService);
  private readonly router = inject(Router);

  readonly aba = signal<Aba>('pistas');
  readonly carregando = signal(true);
  readonly erro = signal<string | null>(null);
  readonly estado = signal<EstadoDto | null>(null);
  readonly personagem = signal<PersonagemDto | null>(null);
  readonly pistas = signal<MinhaPistaDto[]>([]);
  readonly npcs = signal<NpcEncontradoDto[]>([]);
  readonly fixacoes = signal<LinhaFixacao[]>([]);
  readonly especialidades = signal<{ id: string; nome: string }[]>([]);
  readonly pistaAberta = signal<PistaPublicaDto | null>(null);
  readonly npcAberto = signal<NpcDetalheDto | null>(null);

  readonly personagemId = computed(() => this.sessao.personagemId());
  readonly nomePersonagem = computed(() => this.personagem()?.titulo ?? this.sessao.personagemNome() ?? '');

  /** Fixações deste detetive indexadas por "tipo:id" para o card saber se já está no quadro. */
  private readonly proprias = computed(() => {
    const mapa = new Map<string, LinhaFixacao>();
    const id = this.personagemId();
    for (const f of this.fixacoes()) {
      if (f.personagem_id === id) {
        mapa.set(`${f.tipo}:${f.ref_id}`, f);
      }
    }
    return mapa;
  });

  readonly totalFixado = computed(() => this.proprias().size);
  readonly limite = computed(
    () => this.personagem()?.limite_fixacoes ?? this.estado()?.limite_fixacoes_padrao ?? 0,
  );
  readonly semEspaco = computed(() => this.totalFixado() >= this.limite());
  readonly temNovidade = computed(() => this.pistas().some((p) => p.novidade));

  readonly especialidadeNome = computed(() => {
    const id = this.personagem()?.especialidade_id;
    return this.especialidades().find((e) => e.id === id)?.nome ?? null;
  });

  private pararRealtime: (() => void)[] = [];
  private recarga: ReturnType<typeof setTimeout> | null = null;

  async ngOnInit(): Promise<void> {
    if (!this.personagemId()) {
      await this.router.navigate(['/']);
      return;
    }
    await this.carregar();
    this.pararRealtime.push(
      this.realtime.escutar<LinhaFixacao>('fixacoes', () => this.agendarRecarga()),
      this.realtime.escutar('estado_jogo', () => this.agendarRecarga()),
      this.realtime.escutar('notas', () => this.agendarRecarga()),
    );
  }

  ngOnDestroy(): void {
    for (const parar of this.pararRealtime) {
      parar();
    }
    if (this.recarga) {
      clearTimeout(this.recarga);
    }
  }

  /** Uma liberação do mestre mexe em várias linhas de uma vez: agrupa em uma recarga só. */
  private agendarRecarga(): void {
    if (this.recarga) {
      return;
    }
    this.recarga = setTimeout(() => {
      this.recarga = null;
      void this.carregar(true);
    }, 250);
  }

  async carregar(silencioso = false): Promise<void> {
    const id = this.personagemId();
    if (!id) {
      return;
    }
    if (!silencioso) {
      this.carregando.set(true);
    }
    try {
      const [personagens, minhas, npcs, estado, fixacoes, especialidades] = await Promise.all([
        this.dados.personagens(),
        this.dados.minhasPistas(id),
        this.dados.npcsEncontrados(id),
        this.dados.estado(),
        this.supabase.listar<LinhaFixacao>('fixacoes'),
        this.dados.especialidades(),
      ]);
      this.personagem.set(personagens.find((p) => p.id === id) ?? null);
      this.pistas.set(minhas);
      this.npcs.set(npcs);
      this.estado.set(estado);
      this.fixacoes.set(fixacoes);
      this.especialidades.set(especialidades);
      this.erro.set(null);
      this.reajustarModais();
    } catch (e) {
      this.erro.set(e instanceof ErroApi ? e.message : 'Não foi possível abrir a sua pasta.');
    } finally {
      this.carregando.set(false);
    }
  }

  /** O mestre pode trocar de caso ou rebaixar algo: o modal que Sumiu some da tela também. */
  private reajustarModais(): void {
    const aberta = this.pistaAberta();
    if (aberta) {
      const propria = this.pistas().find((m) => m.pista.id === aberta.id)?.pista;
      const doNpc = this.npcAberto()?.pistas.find((p) => p.id === aberta.id);
      this.pistaAberta.set(propria ?? doNpc ?? null);
    }
    const npc = this.npcAberto();
    if (npc && !this.npcs().some((n) => n.id === npc.id)) {
      this.npcAberto.set(null);
    }
  }

  fixacaoDe(tipo: 'pista' | 'npc', refId: string): string | null {
    return this.proprias().get(`${tipo}:${refId}`)?.id ?? null;
  }

  /** O card novo entra na primeira casa livre da cascata do quadro. */
  get indice(): number {
    return this.totalFixado();
  }

  trocarAba(aba: Aba): void {
    this.aba.set(aba);
  }

  async abrirPista(pista: PistaPublicaDto): Promise<void> {
    this.pistaAberta.set(pista);
    const id = this.personagemId();
    if (!id || !this.pistas().some((m) => m.pista.id === pista.id && m.novidade)) {
      return;
    }
    try {
      await this.dados.marcarComoLida(id, pista.id);
      this.pistas.update((lista) =>
        lista.map((m) => (m.pista.id === pista.id ? { ...m, novidade: false } : m)),
      );
    } catch {
      /* A bolinha de novidade não justifica um erro na tela. */
    }
  }

  async abrirNpc(id: string): Promise<void> {
    try {
      this.npcAberto.set(await this.dados.npc(id));
    } catch (e) {
      this.erro.set(e instanceof ErroApi ? e.message : 'Não foi possível abrir esta pessoa.');
    }
  }

  abrirPistaDoNpc(pista: PistaPublicaDto): void {
    void this.abrirPista(pista);
  }

  fecharPista(): void {
    this.pistaAberta.set(null);
  }

  fecharNpc(): void {
    this.npcAberto.set(null);
  }

  aoMudarFixacao(): void {
    void this.carregar(true);
  }

  async trocarPersonagem(): Promise<void> {
    this.sessao.trocarPersonagem();
    await this.router.navigate(['/']);
  }

  irParaQuadro(): void {
    void this.router.navigate(['/quadro']);
  }
}
