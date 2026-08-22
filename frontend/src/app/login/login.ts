import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ClientSessionService, ClientType } from '../core/auth/client-session.service';

@Component({
  imports: [ReactiveFormsModule],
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
  protected readonly form = new FormGroup({
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(4)] }),
  });

  protected selectClient(clientType: ClientType): void {
    this.selectedClient.set(clientType);
  }

  protected login(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const emailName = this.form.controls.email.value.split('@')[0] ?? '';
    const displayName = emailName
      .split(/[._-]/)
      .filter(Boolean)
      .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
      .join(' ');
    const clientType = this.selectedClient();
    this.session.login(clientType, displayName || (clientType === 'company' ? 'Administrator' : 'Client'));
    void this.router.navigateByUrl(clientType === 'company' ? '/company' : '/');
  }
}
