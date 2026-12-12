import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessaoService } from './sessao.service';

/** A área do mestre só abre com a senha validada pelo banco. */
export const mestreGuard: CanActivateFn = async () => {
  const sessao = inject(SessaoService);
  const router = inject(Router);
  if (!sessao.ehMestre()) {
    return router.createUrlTree(['/'], { fragment: 'mestre' });
  }
  const ok = await sessao.garantirSessaoMestre();
  return ok || router.createUrlTree(['/'], { fragment: 'mestre' });
};
