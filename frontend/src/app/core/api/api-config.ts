import { InjectionToken } from '@angular/core';

export const BANKING_API_BASE_URL = new InjectionToken<string>('BANKING_API_BASE_URL', {
  factory: () => '/api/v1',
});
