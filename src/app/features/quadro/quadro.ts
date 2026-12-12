import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { ErroApi } from '../../core/erros';
import { DadosService } from '../../core/dados.service';
import { RealtimeService } from '../../core/realtime.service';
import type { EstadoDto, FixacaoDto, NpcDetalheDto, PistaPublicaDto } from '../../core/supabase.dto';
import { ConteudoNpcComponent } from '../../shared/conteudo-npc';
import { ConteudoPistaComponent } from '../../shared/conteudo-pista';
import { Modal } from '../../shared/modal';

const LARGURA_CARD = 268;
const ALTURA_CARD = 196;
const MARGEM = 16;
/** Abaixo disso o movimento é clique, não arraste. */
const LIMITE_ARRASTE = 5;

interface Arraste {
  fixacaoId: string;
  x: number;
  y: number;
  pegoX: number;
  pegoY: number;
  moveu: boolean;
}

/** Quadro da mesa: cards arrastáveis, sincronizados, com as fontes grandes para a TV. */
@Component({
  selector: 'app-quadro',
  imports: [Modal, ConteudoPistaComponent, ConteudoNpcComponent],
  templateUrl: './quadro.html',
  styleUrl: './quadro.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Quadro implements OnInit, OnDestroy {
  private readonly dados = inject(DadosService);
  private readonly realtime = inject(RealtimeService);
  private readonly router = inject(Router);

  readonly quadro = signal<FixacaoDto[]>([]);
  readonly estado = signal<EstadoDto | null>(null);
  readonly carregando = signal(true);
  readonly erro = signal<string | null>(null);
  readonly arrastando = signal<Arraste | null>(null);
  readonly pistaAberta = signal<PistaPublicaDto | null>(null);
  readonly npcAberto = signal<NpcDetalheDto | null>(null);
  readonly emTelaCheia = signal(false);

  readonly areaDeTrabalho = viewChild<ElementRef<HTMLDivElement>>('area');

  readonly acoes = [
    { numero: 1, texto: 'Investigar algo' },
    { numero: 2, texto: 'Interrogar alguém' },
    { numero: 3, texto: 'Ajudar outro jogador' },
  ];

  readonly larguraMinima = computed(() => {
    const cards = this.quadro();
    if (cards.length === 0) {
      return '100%';
    }
    const maxX = Math.max(0, ...cards.map((f) => f.x));
    return `${maxX + LARGURA_CARD + MARGEM}px`;
  });

  readonly alturaMinima = computed(() => {
    const cards = this.quadro();
    if (cards.length === 0) {
      return '100%';
    }
    const maxY = Math.max(0, ...cards.map((f) => f.y));
    return `${maxY + ALTURA_CARD + MARGEM}px`;
  });

  private parar: (() => void)[] = [];
  private recarga: ReturnType<typeof setTimeout> | null = null;
  private acabeiDeArrastar = false;

  async ngOnInit(): Promise<void> {
    document.body.classList.add('modo-quadro');
    window.addEventListener('fullscreenchange', this.aoMudarTelaCheia);
    await this.carregar();
    this.parar.push(
      this.realtime.escutar('fixacoes', () => this.agendarRecarga()),
      this.realtime.escutar('estado_jogo', () => this.agendarRecarga()),
      this.realtime.escutar('notas', () => this.agendarRecarga()),
    );
  }

  ngOnDestroy(): void {
    document.body.classList.remove('modo-quadro');
    window.removeEventListener('fullscreenchange', this.aoMudarTelaCheia);
    for (const parar of this.parar) {
      parar();
    }
    if (this.recarga) {
      clearTimeout(this.recarga);
    }
  }

  /** Um arraste em andamento manda no card: a recarga espera ele soltar. */
  private agendarRecarga(): void {
    if (this.arrastando()) {
      return;
    }
    if (this.recarga) {
      return;
    }
    this.recarga = setTimeout(() => {
      this.recarga = null;
      void this.carregar();
    }, 200);
  }

  async carregar(): Promise<void> {
    try {
      const [quadro, estado] = await Promise.all([this.dados.quadro(), this.dados.estado()]);
      this.quadro.set(quadro);
      this.estado.set(estado);
      this.erro.set(null);
    } catch (e) {
      this.erro.set(e instanceof ErroApi ? e.message : 'Não foi possível carregar o quadro.');
    } finally {
      this.carregando.set(false);
    }
  }

  /* ------------------------------ Arrastar ------------------------------ */

  aoSegurar(evento: PointerEvent, fixacao: FixacaoDto): void {
    if (evento.button !== 0 && evento.pointerType === 'mouse') {
      return;
    }
    const area = this.areaDeTrabalho()?.nativeElement;
    if (!area) {
      return;
    }
    area.setPointerCapture(evento.pointerId);
    const retangulo = area.getBoundingClientRect();
    this.arrastando.set({
      fixacaoId: fixacao.fixacao_id,
      x: fixacao.x,
      y: fixacao.y,
      pegoX: evento.clientX - retangulo.left + area.scrollLeft - fixacao.x,
      pegoY: evento.clientY - retangulo.top + area.scrollTop - fixacao.y,
      moveu: false,
    });
  }

  aoMover(evento: PointerEvent): void {
    const arraste = this.arrastando();
    const area = this.areaDeTrabalho()?.nativeElement;
    if (!arraste || !area) {
      return;
    }
    const retangulo = area.getBoundingClientRect();
    const x = evento.clientX - retangulo.left + area.scrollLeft - arraste.pegoX;
    const y = evento.clientY - retangulo.top + area.scrollTop - arraste.pegoY;
    const limitadoX = Math.max(MARGEM, Math.min(x, area.scrollWidth - LARGURA_CARD - MARGEM));
    const limitadoY = Math.max(MARGEM, Math.min(y, area.scrollHeight - ALTURA_CARD - MARGEM));
    if (!arraste.moveu && Math.hypot(limitadoX - arraste.x, limitadoY - arraste.y) < LIMITE_ARRASTE) {
      return;
    }
    this.arrastando.set({ ...arraste, x: limitadoX, y: limitadoY, moveu: true });
  }

  async aoSoltar(evento: PointerEvent): Promise<void> {
    const arraste = this.arrastando();
    const area = this.areaDeTrabalho()?.nativeElement;
    if (!arraste || !area) {
      return;
    }
    try {
      area.releasePointerCapture?.(evento.pointerId);
    } catch {
      /* O ponteiro já foi liberado (pointercancel): não há captura para soltar. */
    }
    this.arrastando.set(null);
    this.acabeiDeArrastar = arraste.moveu;
    if (!arraste.moveu) {
      return;
    }
    const fixado = this.quadro().find((f) => f.fixacao_id === arraste.fixacaoId);
    if (fixado) {
      this.quadro.update((lista) =>
        lista.map((f) => (f.fixacao_id === arraste.fixacaoId ? { ...f, x: arraste.x, y: arraste.y } : f)),
      );
    }
    try {
      await this.dados.moverFixacao(arraste.fixacaoId, Math.round(arraste.x), Math.round(arraste.y));
    } catch (e) {
      this.erro.set(e instanceof ErroApi ? e.message : 'A posição do card não salvou.');
      await this.carregar();
    }
  }

  /** posição atual do card: a do arraste enquanto o dedo não saiu da tela. */
  posicaoDe(fixacao: FixacaoDto): { transform: string; arrastando: boolean } {
    const arraste = this.arrastando();
    const ativo = arraste !== null && arraste.fixacaoId === fixacao.fixacao_id;
    const x = ativo ? arraste.x : fixacao.x;
    const y = ativo ? arraste.y : fixacao.y;
    return { transform: `translate3d(${x}px, ${y}px, 0)`, arrastando: ativo };
  }

  /* ------------------------------- Aberturas ------------------------------ */

  /** O clique dispara depois do ponteiro solto: um arraste não pode abrir o card. */
  aoClicarCard(fixacao: FixacaoDto): void {
    if (this.acabeiDeArrastar) {
      this.acabeiDeArrastar = false;
      return;
    }
    if (fixacao.tipo === 'pista') {
      this.pistaAberta.set(fixacao.conteudo);
      this.npcAberto.set(null);
    } else {
      void this.abrirNpc(fixacao.conteudo.id);
    }
  }

  abrirPistaDaNpc(pista: PistaPublicaDto): void {
    this.pistaAberta.set(pista);
  }

  private async abrirNpc(id: string): Promise<void> {
    try {
      this.npcAberto.set(await this.dados.npc(id));
      this.pistaAberta.set(null);
    } catch (e) {
      this.erro.set(e instanceof ErroApi ? e.message : 'Não foi possível abrir esta pessoa.');
    }
  }

  aoClicarNoNpc(id: string): void {
    void this.abrirNpc(id);
  }

  fechar(): void {
    this.pistaAberta.set(null);
    this.npcAberto.set(null);
  }

  /* ------------------------------- Moldura ------------------------------- */

  readonly telaCheiaDisponivel =
    typeof document !== 'undefined' && !!document.documentElement.requestFullscreen;

  readonly aoMudarTelaCheia = (): void => {
    this.emTelaCheia.set(!!document.fullscreenElement);
  };

  alternarTelaCheia(): void {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen?.();
    }
  }

  voltar(): void {
    void this.router.navigate(['/']);
  }
}
