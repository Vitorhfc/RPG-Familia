import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ErroApi } from '../../core/erros';
import { SessaoService } from '../../core/sessao.service';
import type { PersonagemDto } from '../../core/supabase.dto';
import { SupabaseService } from '../../core/supabase.service';

type Modo = 'menu' | 'jogador' | 'mestre';

@Component({
  selector: 'app-entrada',
  imports: [FormsModule],
  templateUrl: './entrada.html',
  styleUrl: './entrada.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Entrada implements OnInit {
  private readonly supabase = inject(SupabaseService);
  private readonly sessao = inject(SessaoService);
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);

  readonly modo = signal<Modo>('menu');
  readonly personagens = signal<PersonagemDto[]>([]);
  readonly carregando = signal(false);
  readonly erro = signal<string | null>(null);
  readonly senha = signal('');
  readonly validando = signal(false);

  readonly configurado = this.supabase.configurado;
  readonly personagemAtual = this.sessao.personagemNome;

  async ngOnInit(): Promise<void> {
    this.modo.set(this.rota.snapshot.fragment === 'mestre' ? 'mestre' : 'menu');
    await this.carregar();
  }

  async carregar(): Promise<void> {
    this.erro.set(null);
    if (!this.configurado) {
      this.erro.set(
        'O app ainda não aponta para um projeto Supabase. Preencha src/environments/environment.ts.',
      );
      return;
    }
    this.carregando.set(true);
    try {
      const lista = await this.supabase.listar<PersonagemDto>('personagens', 'ordem');
      this.personagens.set(lista);
      if (lista.length === 0) {
        this.erro.set('Nenhum personagem cadastrado. Rode os arquivos de seed.');
      }
    } catch (e) {
      this.erro.set(e instanceof ErroApi ? e.message : 'Não foi possível ler os personagens.');
    } finally {
      this.carregando.set(false);
    }
  }

  abrir(modo: Modo): void {
    this.modo.set(modo);
  }

  voltar(): void {
    this.modo.set('menu');
  }

  escolher(personagem: PersonagemDto): void {
    this.sessao.escolherPersonagem(personagem.id, personagem.titulo);
    void this.router.navigate(['/jogador']);
  }

  continuar(): void {
    void this.router.navigate(['/jogador']);
  }

  trocar(): void {
    this.sessao.trocarPersonagem();
    this.modo.set('jogador');
  }

  abrirQuadro(): void {
    void this.router.navigate(['/quadro']);
  }

  /** O mestre não precisa de nome de personagem: o acesso é só a senha. */
  async entrar(): Promise<void> {
    const senha = this.senha();
    if (!senha || this.validando()) {
      return;
    }
    this.erro.set(null);
    this.validando.set(true);
    try {
      await this.sessao.entrarComoMestre(senha);
      await this.router.navigate(['/mestre']);
    } catch (e) {
      this.erro.set(e instanceof ErroApi ? e.message : 'Não foi possível entrar.');
      this.senha.set('');
    } finally {
      this.validando.set(false);
    }
  }
}
