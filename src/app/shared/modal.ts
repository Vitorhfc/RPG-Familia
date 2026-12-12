import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  inject,
  output,
  viewChild,
} from '@angular/core';

/**
 * Casca de modal em tela cheia.
 * Fecha por Esc, por clique fora do painel ou pelo botão que o próprio conteúdo renderiza.
 */
@Component({
  selector: 'app-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="modal" (click)="noFundo($event)">
      <div class="modal__painel" role="dialog" aria-modal="true" tabindex="-1" #painel>
        <ng-content />
      </div>
    </div>
  `,
})
export class Modal implements AfterViewInit, OnDestroy {
  readonly fechar = output<void>();
  private readonly painel = viewChild.required<ElementRef<HTMLElement>>('painel');

  ngAfterViewInit(): void {
    this.painel().nativeElement.focus();
    document.body.classList.add('sem-scroll');
  }

  ngOnDestroy(): void {
    document.body.classList.remove('sem-scroll');
  }

  @HostListener('document:keydown.escape')
  aoPressionarEsc(): void {
    this.fechar.emit();
  }

  noFundo(evento: MouseEvent): void {
    if ((evento.target as HTMLElement).classList.contains('modal')) {
      this.fechar.emit();
    }
  }
}
