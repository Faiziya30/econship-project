import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAuthenticated() ? true : inject(Router).createUrlTree(['/login']);
};

export const roleGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const roles = route.data['roles'] as string[] | undefined;
  if (!roles || auth.hasRole(roles)) return true;
  const role = auth.user()?.role;
  return inject(Router).createUrlTree([
    role === 'merchant' ? '/workspace/merchant' : role === 'admin' ? '/workspace/admin' : '/workspace/dashboard'
  ]);
};
