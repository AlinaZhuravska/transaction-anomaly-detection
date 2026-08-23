import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ClientSessionService } from './client-session.service';

@Component({
  selector: 'app-logout-button',
  styles: `
    :host { display: inline-flex; flex: 0 0 auto; margin-left: auto; }
    button { min-height: 36px; display: inline-flex; align-items: center; gap: 6px; padding: 8px 12px; border: 1px solid #b7c9d5; border-radius: 10px; color: #173f61; background: white; font: inherit; font-size: 11px; font-weight: 800; cursor: pointer; transition: border-color .16s ease, background .16s ease; }
    button:hover { border-color: #245f91; background: #eaf2f8; }
    button:focus-visible { outline: 3px solid rgba(36, 95, 145, .38); outline-offset: 3px; }
    span { font-size: 13px; transform: rotate(180deg); }
    @media (max-width: 600px) { button { min-height: 32px; padding: 6px 9px; } }
    @media (prefers-reduced-motion: reduce) { button { transition-duration: .01ms; } }
  `,
  template: `<button type="button" (click)="logout()"><span aria-hidden="true">↗</span> Log out</button>`,
})
export class LogoutButton {
  private readonly router = inject(Router);
  private readonly session = inject(ClientSessionService);

  protected logout(): void {
    this.session.logout();
    void this.router.navigateByUrl('/login');
  }
}
