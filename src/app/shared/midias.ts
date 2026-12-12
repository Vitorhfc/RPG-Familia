import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import type { MidiaDto } from '../core/supabase.dto';
import { SupabaseService } from '../core/supabase.service';

/** Reproduz as mídias de um nível de pista. Uma pista sem mídia não renderiza nada. */
@Component({
  selector: 'app-midias',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (item of midias(); track item.id ?? item.path) {
      <figure class="midia-bloco">
        @switch (item.tipo) {
          @case ('imagem') {
            <img class="midia" [src]="url(item.path)" [alt]="item.legenda || 'Imagem da pista'" loading="lazy" />
          }
          @case ('audio') {
            <audio class="midia midia--audio" controls [src]="url(item.path)"></audio>
          }
          @case ('video') {
            <video class="midia" controls playsinline [src]="url(item.path)"></video>
          }
        }
        @if (item.legenda) {
          <figcaption class="texto-menor texto-suave">{{ item.legenda }}</figcaption>
        }
      </figure>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .midia-bloco {
      margin: 12px 0;
    }
    .midia--audio {
      height: 44px;
      background: var(--cor-superficie);
    }
  `,
})
export class MidiasComponent {
  private readonly supabase = inject(SupabaseService);
  readonly midias = input<MidiaDto[]>([]);

  url(path: string): string {
    return this.supabase.urlMidia(path) ?? '';
  }
}
