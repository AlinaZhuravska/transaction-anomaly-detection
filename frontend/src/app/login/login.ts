import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ClientSessionService, ClientType } from '../core/auth/client-session.service';

@Component({
  selector: 'app-login',
  styleUrl: './login.scss',
  templateUrl: './login.html',
})
export class Login {
  private readonly router = inject(Router);
  private readonly session = inject(ClientSessionService);
  private readonly route = inject(ActivatedRoute);

  protected readonly selectedClient = signal<ClientType>(
    this.route.snapshot.queryParamMap.get('client') === 'company' ? 'company' : 'private',
  );
  protected selectClient(clientType: ClientType): void {
    this.selectedClient.set(clientType);
  }

  protected login(): void {
    const clientType = this.selectedClient();
    this.session.login(clientType, clientType === 'company' ? 'Administrator' : 'Mira');
    void this.router.navigateByUrl(clientType === 'company' ? '/company' : '/');
  }
}
