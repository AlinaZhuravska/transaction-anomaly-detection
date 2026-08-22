import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { ClientSessionService, ClientType } from './client-session.service';

function clientAccessGuard(expectedClientType: ClientType): CanActivateFn {
  return () => {
    const session = inject(ClientSessionService);
    const router = inject(Router);
    return session.clientType() === expectedClientType
      ? true
      : router.createUrlTree(['/login'], { queryParams: { client: expectedClientType } });
  };
}

export const privateClientGuard = clientAccessGuard('private');
export const companyClientGuard = clientAccessGuard('company');
