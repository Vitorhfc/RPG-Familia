import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DadosService } from '../../core/dados.service';
import type { NivelCatalogoDto } from '../../core/supabase.dto';
import { MestreStore } from './mestre.store';

/** Painel de liberação: para quem, qual pista, qual nível e o d20 que rolou na mesa. */
@Component({
  selector: 'app-mestre-liberacao',
  imports: [FormsModule],
  templateUrl: './liberacao.html',
  styleUrl: './liberacao.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Liberacao implements OnInit {
  private readonly dados = inject(DadosService);
  readonly store = inject(MestreStore);

  readonly pistaId = signal<string | null>(null);
  readonly nivel = signal<number | null>(null);
  readonly paraTodos = signal(true);
  readonly selecionados = signal<Set<string>>(new Set());
  readonly d20 = signal<string>('');

  readonly personagemOpcoes = computed(() => this.store.catalogo()?.personagens ?? []);
  readonly pistaOpcoes = computed(() => this.store.catalogo()?.pistas ?? []);
  readonly pista = computed(() => this.store.pista(this.pistaId()));
  readonly niveis = computed<NivelCatalogoDto[]>(() => this.pista()?.niveis ?? []);
  /** Pista global vai para a mesa inteira: a escolha de público fica bloqueada. */
  readonly publica = computed(() => this.pista()?.tipo === 'global');
  readonly nivelEscolhido = computed(() => this.niveis().find((n) => n.nivel === this.nivel()) ?? null);

  readonly nomesDeNpc = computed(() => {
    const nomes = (this.pista()?.npcs ?? []).map((n) => n.nome);
    return nomes.length === 0 ? 'nenhum' : nomes.join(', ');
  });

  readonly podeLiberar = computed(
    () =>
      this.pista() !== null &&
      this.nivel() !== null &&
      (this.paraTodos() || this.selecionados().size > 0),
  );

  async ngOnInit(): Promise<void> {
    if (!this.store.catalogo()) {
      await this.store.carregar();
    }
    const proposta = this.store.consumirProposta();
    if (proposta) {
      this.pistaId.set(proposta.pistaId);
      this.nivel.set(proposta.nivel);
      this.d20.set(proposta.d20 === null ? '' : String(proposta.d20));
      if (proposta.personagens) {
        this.paraTodos.set(false);
        this.selecionados.set(new Set(proposta.personagens));
      } else {
        this.paraTodos.set(true);
      }
    }
  }

  escolherPista(id: string): void {
    this.pistaId.set(id || null);
    const niveis = this.pista()?.niveis ?? [];
    this.nivel.set(niveis.length === 1 ? niveis[0].nivel : null);
    if (this.pista()?.tipo === 'global') {
      this.paraTodos.set(true);
    }
  }

  alternarPersonagem(id: string): void {
    const novos = new Set(this.selecionados());
    if (novos.has(id)) {
      novos.delete(id);
    } else {
      novos.add(id);
    }
    this.selecionados.set(novos);
  }

  estaSelecionado(id: string): boolean {
    return this.selecionados().has(id);
  }

  private get d20Numero(): number | null {
    const bruto = Number.parseInt(this.d20(), 10);
    return Number.isFinite(bruto) && bruto >= 1 && bruto <= 20 ? bruto : null;
  }

  async liberar(): Promise<void> {
    const pista = this.pista();
    const nivel = this.nivel();
    if (!pista || nivel === null) {
      return;
    }
    const alvo = this.paraTodos() || this.publica() ? null : [...this.selecionados()];
    const d20 = this.d20Numero;
    const ok = await this.store.executar(
      () => this.dados.liberarPista(this.store.senha, pista.id, alvo, nivel, d20),
      `Nível ${nivel} de "${pista.titulo}" entregue.`,
    );
    if (ok) {
      this.nivel.set(null);
      this.d20.set('');
      this.selecionados.set(new Set());
      this.paraTodos.set(true);
    }
  }
}
