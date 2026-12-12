import { Injectable } from '@angular/core';
import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';
import { ErroApi, traduzErro } from './erros';

/**
 * Único ponto de contato com o Supabase.
 * Nenhuma tela fala com o cliente direto: leituras de conteúdo passam por RPC,
 * e as tabelas lidas diretamente são só as liberadas pelo RLS (personagens e estado).
 */
@Injectable({ providedIn: 'root' })
export class SupabaseService {
  private readonly _cliente: SupabaseClient | null = this.criar();

  private criar(): SupabaseClient | null {
    const pronto =
      !!environment.supabaseUrl &&
      /^https:\/\/.+\.supabase\.(co|in)$/i.test(environment.supabaseUrl) &&
      !!environment.supabaseAnonKey &&
      environment.supabaseAnonKey !== 'SUBSTITUA_A_CHAVE_ANON';
    if (!pronto) {
      return null;
    }
    return createClient(environment.supabaseUrl, environment.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      realtime: { params: { eventsPerSecond: 20 } },
    });
  }

  get configurado(): boolean {
    return this._cliente !== null;
  }

  private get cliente(): SupabaseClient {
    if (!this._cliente) {
      throw new ErroApi('NAO_CONFIGURADO', 'O app ainda não aponta para um projeto Supabase.');
    }
    return this._cliente;
  }

  /** Chama uma RPC e traduz o erro para uma mensagem de interface. */
  async rpc<T>(nome: string, args: Record<string, unknown> = {}): Promise<T> {
    try {
      const { data, error } = await this.cliente.rpc(nome, args);
      if (error) {
        throw traduzErro(error.message);
      }
      return data as T;
    } catch (e) {
      if (e instanceof ErroApi) {
        throw e;
      }
      throw traduzErro(e instanceof Error ? e.message : String(e));
    }
  }

  /** Select direto, só para as tabelas que o RLS abre para anon. */
  async listar<T>(tabela: 'personagens' | 'especialidades' | 'fixacoes' | 'notas' | 'estado_jogo', ordem?: string): Promise<T[]> {
    try {
      let consulta = this.cliente.from(tabela).select('*');
      if (ordem) {
        consulta = consulta.order(ordem);
      }
      const { data, error } = await consulta;
      if (error) {
        throw traduzErro(error.message);
      }
      return (data ?? []) as T[];
    } catch (e) {
      if (e instanceof ErroApi) {
        throw e;
      }
      throw traduzErro(e instanceof Error ? e.message : String(e));
    }
  }

  /** Monta a URL pública da mídia a partir do storage_path devolvido pelas RPCs. */
  urlMidia(path: string | null | undefined): string | null {
    if (!path) {
      return null;
    }
    if (/^https?:\/\//i.test(path)) {
      return path;
    }
    return `${environment.supabaseUrl}/storage/v1/object/public/${environment.supabaseMediaBucket}/${path}`;
  }

  criarCanal(nome: string): RealtimeChannel {
    return this.cliente.channel(`${nome}_${Math.random().toString(36).slice(2, 8)}`);
  }

  async removerCanal(canal: RealtimeChannel): Promise<void> {
    try {
      await this.cliente.removeChannel(canal);
    } catch {
      /* Canal já removido: nada a fazer. */
    }
  }
}
