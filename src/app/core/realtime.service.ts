import { Injectable, NgZone, inject } from '@angular/core';
import type { RealtimeChannel, RealtimePostgresChangesFilter, RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { SupabaseService } from './supabase.service';

export type TabelaRealtime = 'fixacoes' | 'notas' | 'estado_jogo';

export interface Mudanca<T> {
  acao: 'INSERT' | 'UPDATE' | 'DELETE';
  novo: T | null;
  velho: T | null;
  /** true quando o aviso vem de uma (re)inscrição, e não de um evento real. */
  reconexao: boolean;
}

/**
 * O Realtime não reemite eventos perdidos durante uma queda. Por isso a (re)inscrição
 * também dispara aoMudar: a tela rebusca o que precisa pelas RPCs e continua certa.
 */
@Injectable({ providedIn: 'root' })
export class RealtimeService {
  private readonly supabase = inject(SupabaseService);
  private readonly zona = inject(NgZone);

  escutar<T>(tabela: TabelaRealtime, aoMudar: (mudanca: Mudanca<T>) => void): () => void {
    if (!this.supabase.configurado) {
      return () => undefined;
    }

    const config: RealtimePostgresChangesFilter<'*'> = { event: '*', schema: 'public', table: tabela };
    let canal: RealtimeChannel | null = null;
    let vivo = true;
    let jaInscrito = false;

    const receber = (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => {
      aoMudar({
        acao: payload.eventType as Mudanca<T>['acao'],
        novo: (payload.new ?? null) as T | null,
        velho: (payload.old ?? null) as T | null,
        reconexao: false,
      });
    };

    const notificarReconexao = () =>
      aoMudar({ acao: 'UPDATE', novo: null, velho: null, reconexao: true });

    const assinar = () => {
      if (!vivo) {
        return;
      }
      if (canal) {
        void this.supabase.removerCanal(canal);
      }
      canal = this.supabase.criarCanal(`rt_${tabela}`).on('postgres_changes', config, receber);
      canal.subscribe((status) => {
        if (!vivo) {
          return;
        }
        if (status === 'SUBSCRIBED') {
          if (jaInscrito) {
            this.zona.run(notificarReconexao);
          }
          jaInscrito = true;
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          this.zona.runOutsideAngular(() => setTimeout(assinar, 2000));
        }
      });
    };

    this.zona.runOutsideAngular(assinar);
    const aoVoltarOnline = () => this.zona.runOutsideAngular(assinar);
    window.addEventListener('online', aoVoltarOnline);

    return () => {
      vivo = false;
      window.removeEventListener('online', aoVoltarOnline);
      if (canal) {
        void this.supabase.removerCanal(canal);
        canal = null;
      }
    };
  }
}
