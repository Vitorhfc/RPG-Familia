import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DadoInvalidoError, resolverTeste, type TesteResultado } from '../../core/regras-teste';
import type { PersonagemCatalogoDto, PistaCatalogoDto } from '../../core/supabase.dto';
import { MestreStore } from './mestre.store';

/**
 * Calculadora de teste. Faz a conta da seção 4 e sugere; não rola dado nem registra nada.
 * O mestre confirma (ou muda) no painel de liberação.
 */
@Component({
  selector: 'app-mestre-calculadora',
  imports: [FormsModule],
  templateUrl: './calculadora.html',
  styles: `
    :host {
      display: grid;
      gap: var(--fresta);
    }
    .grade-2 {
      margin-top: 12px;
    }
    .caixinhas {
      display: flex;
      gap: 16px;
      flex-wrap: wrap;
      margin-top: 12px;
    }
    .caixinha {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: var(--texto-menor);
      color: var(--cor-texto-suave);
      cursor: pointer;
    }
    .caixinha input {
      width: 18px;
      height: 18px;
      accent-color: var(--cor-destaque);
    }
    .calculadora__aviso {
      margin: 0;
    }
    .resultado {
      border-color: var(--cor-destaque);
    }
    .resultado__titulo {
      font-size: var(--texto-menor);
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--cor-destaque);
      margin: 0 0 6px;
    }
    .resultado__nivel strong {
      font-family: var(--fonte-titulo);
      font-size: var(--texto-hero);
      color: var(--cor-destaque-suave);
      margin-right: 8px;
    }
    .resultado__passos {
      margin: 10px 0 16px;
      padding-left: 20px;
      font-size: var(--texto-menor);
      color: var(--cor-texto-suave);
      display: grid;
      gap: 4px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Calculadora {
  private readonly store = inject(MestreStore);
  private readonly router = inject(Router);

  readonly pistaId = signal<string | null>(null);
  readonly testadorId = signal<string | null>(null);
  readonly ajudanteId = signal<string | null>(null);
  readonly dado = signal<string>('');
  readonly dadoAjudante = signal<string>('');
  /** null = usa o que as especialidades dizem; true/false = o mestre acertou na mão. */
  readonly overrideTestador = signal<boolean | null>(null);
  readonly overrideAjudante = signal<boolean | null>(null);

  readonly pistas = computed(() => this.store.catalogo()?.pistas ?? []);
  readonly personagens = computed(() => this.store.catalogo()?.personagens ?? []);
  readonly pista = computed(() => this.pistas().find((p) => p.id === this.pistaId()) ?? null);
  readonly testador = computed(() => this.personagens().find((p) => p.id === this.testadorId()) ?? null);
  readonly ajudante = computed(() => this.personagens().find((p) => p.id === this.ajudanteId()) ?? null);

  readonly personagensSemTestador = computed(() =>
    this.personagens().filter((p) => p.id !== this.testadorId()),
  );

  readonly autoTestador = computed(() => ehEspecialista(this.testador(), this.pista()));
  readonly autoAjudante = computed(() => ehEspecialista(this.ajudante(), this.pista()));
  readonly especialistaTestador = computed(() => this.overrideTestador() ?? this.autoTestador());
  readonly especialistaAjudante = computed(() => this.overrideAjudante() ?? this.autoAjudante());

  private readonly dadoNumero = computed(() => paraDado(this.dado()));
  private readonly dadoAjudanteNumero = computed(() => paraDado(this.dadoAjudante()));

  readonly pronto = computed(
    () =>
      this.pista() !== null &&
      this.testador() !== null &&
      this.dadoNumero() !== null &&
      (!this.ajudanteId() || this.dadoAjudanteNumero() !== null),
  );

  readonly resultado = computed<{ valor: TesteResultado | null; erro: string | null }>(() => {
    const pista = this.pista();
    const dadoTestador = this.dadoNumero();
    if (!pista || dadoTestador === null || this.testador() === null) {
      return { valor: null, erro: null };
    }
    try {
      return {
        valor: resolverTeste({
          dadoTestador,
          testadorEspecialista: this.especialistaTestador(),
          dadoAjudante: this.ajudanteId() ? this.dadoAjudanteNumero() : null,
          ajudanteEspecialista: this.especialistaAjudante(),
          niveisExistentes: pista.niveis.map((n) => n.nivel),
        }),
        erro: null,
      };
    } catch (e) {
      return {
        valor: null,
        erro:
          e instanceof DadoInvalidoError
            ? e.message
            : 'Preencha os dados para a calculadora conseguir ler o resultado.',
      };
    }
  });

  alternarTestador(): void {
    this.overrideTestador.set(!this.especialistaTestador());
  }

  alternarAjudante(): void {
    this.overrideAjudante.set(!this.especialistaAjudante());
  }

  escolherPista(id: string): void {
    this.pistaId.set(id || null);
    this.overrideTestador.set(null);
    this.overrideAjudante.set(null);
  }

  escolherTestador(id: string): void {
    this.testadorId.set(id || null);
    if (this.ajudanteId() === id) {
      this.ajudanteId.set(null);
      this.dadoAjudante.set('');
    }
    this.overrideTestador.set(null);
  }

  escolherAjudante(id: string): void {
    this.ajudanteId.set(id || null);
    this.overrideAjudante.set(null);
    if (!id) {
      this.dadoAjudante.set('');
    }
  }

  readonly ajusteManual = computed(() => this.overrideTestador() !== null || this.overrideAjudante() !== null);

  async levarParaPainel(resultado: TesteResultado): Promise<void> {
    const pista = this.pista();
    if (!pista) {
      return;
    }
    this.store.propor({
      pistaId: pista.id,
      nivel: resultado.nivelSugerido,
      d20: this.dadoNumero(),
      personagens: [this.testadorId() as string],
    });
    await this.router.navigate(['/mestre/liberacao']);
  }
}

function paraDado(bruto: string): number | null {
  const numero = Number.parseInt(bruto, 10);
  return Number.isInteger(numero) && numero >= 1 && numero <= 20 ? numero : null;
}

/** Pista sem área (ou global) não tem especialista: ninguém é "da matéria". */
function ehEspecialista(pessoa: PersonagemCatalogoDto | null, pista: PistaCatalogoDto | null): boolean {
  if (!pessoa || !pista || !pista.especialidade) {
    return false;
  }
  return pessoa.especialidade === pista.especialidade;
}
