import { Injectable, computed, inject, signal } from '@angular/core';
import { SupabaseService } from './supabase.service';

const CHAVE_PERSONAGEM = 'agencia-iris:personagem';
const CHAVE_NOME = 'agencia-iris:personagem-nome';
const CHAVE_SENHA = 'agencia-iris:senha-mestre';

/**
 * Sessão do dispositivo.
 * - Jogador: a escolha do personagem vive em localStorage (não há bloqueio de dispositivo).
 * - Mestre: a senha vive em sessionStorage apenas. Ela é o que autoriza as RPCs de mestre;
 *   ao fechar a aba ela desaparece, e nada de credencial vai para o localStorage.
 */
@Injectable({ providedIn: 'root' })
export class SessaoService {
  private readonly supabase = inject(SupabaseService);

  private readonly _personagemId = signal<string | null>(this.lerLocal(CHAVE_PERSONAGEM));
  private readonly _personagemNome = signal<string | null>(this.lerLocal(CHAVE_NOME));
  private readonly _senhaMestre = signal<string | null>(this.lerSessao(CHAVE_SENHA));

  readonly personagemId = this._personagemId.asReadonly();
  readonly personagemNome = this._personagemNome.asReadonly();
  readonly temPersonagem = computed(() => this._personagemId() !== null);
  readonly ehMestre = computed(() => this._senhaMestre() !== null);

  get senhaMestre(): string | null {
    return this._senhaMestre();
  }

  escolherPersonagem(id: string, nome: string): void {
    this._personagemId.set(id);
    this._personagemNome.set(nome);
    localStorage.setItem(CHAVE_PERSONAGEM, id);
    localStorage.setItem(CHAVE_NOME, nome);
  }

  trocarPersonagem(): void {
    this._personagemId.set(null);
    this._personagemNome.set(null);
    localStorage.removeItem(CHAVE_PERSONAGEM);
    localStorage.removeItem(CHAVE_NOME);
  }

  async entrarComoMestre(senha: string): Promise<void> {
    await this.supabase.rpc('validar_senha_mestre', { p_senha: senha });
    this._senhaMestre.set(senha);
    sessionStorage.setItem(CHAVE_SENHA, senha);
  }

  sairComoMestre(): void {
    this._senhaMestre.set(null);
    sessionStorage.removeItem(CHAVE_SENHA);
  }

  /** Depois de trocar a senha no banco, a aba do mestre passa a usar a nova. */
  atualizarSenhaMestre(novaSenha: string): void {
    this._senhaMestre.set(novaSenha);
    sessionStorage.setItem(CHAVE_SENHA, novaSenha);
  }

  /** Usado pela rota protegida: revalida a senha guardada antes de abrir a área do mestre. */
  async garantirSessaoMestre(): Promise<boolean> {
    const senha = this._senhaMestre();
    if (!senha) {
      return false;
    }
    try {
      await this.supabase.rpc('validar_senha_mestre', { p_senha: senha });
      return true;
    } catch {
      this.sairComoMestre();
      return false;
    }
  }

  private lerLocal(chave: string): string | null {
    try {
      return localStorage.getItem(chave);
    } catch {
      return null;
    }
  }

  private lerSessao(chave: string): string | null {
    try {
      return sessionStorage.getItem(chave);
    } catch {
      return null;
    }
  }
}
