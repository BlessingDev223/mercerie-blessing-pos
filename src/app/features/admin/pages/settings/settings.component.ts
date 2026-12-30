import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatTableModule } from '@angular/material/table';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { AuthService } from '@core/services/auth.service';
import { UserService } from '@core/services/user.service';
import { User, UserRole } from '@core/models/user.model';

/**
 * CDC 4.3 : "gestion des comptes utilisateurs" — accès ADMIN uniquement
 * (protégé par roleGuard(['ADMIN']) au niveau du routing, voir app.routes.ts).
 */
@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatTableModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
  ],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
})
export class SettingsComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly userService = inject(UserService);
  private readonly authService = inject(AuthService);

  readonly users = signal<User[]>([]);
  readonly loading = signal(true);
  readonly creating = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly displayedColumns = ['fullName', 'email', 'role', 'active'];

  readonly createForm = this.fb.nonNullable.group({
    fullName: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    role: ['CASHIER' as UserRole, Validators.required],
  });

  ngOnInit(): void {
    this.loadUsers();
  }

  /** Un admin ne doit pas pouvoir se rétrograder/désactiver lui-même par erreur depuis ce tableau */
  isCurrentUser(user: User): boolean {
    return user.id === this.authService.currentUser()?.id;
  }

  createUser(): void {
    if (this.createForm.invalid) return;
    this.creating.set(true);
    this.errorMessage.set(null);

    this.userService.create(this.createForm.getRawValue()).subscribe({
      next: () => {
        this.creating.set(false);
        this.createForm.reset({ role: 'CASHIER' });
        this.loadUsers();
      },
      error: (err) => {
        this.creating.set(false);
        this.errorMessage.set(err.error?.message ?? 'Erreur lors de la création du compte.');
      },
    });
  }

  updateRole(user: User, role: UserRole): void {
    this.userService.update(user.id, { role }).subscribe({
      next: (updated) => this.replaceUser(updated),
      error: (err) => this.errorMessage.set(err.error?.message ?? 'Erreur lors de la mise à jour.'),
    });
  }

  toggleActive(user: User): void {
    this.userService.update(user.id, { active: !user.active }).subscribe({
      next: (updated) => this.replaceUser(updated),
      error: (err) => {
        this.errorMessage.set(err.error?.message ?? 'Erreur lors de la mise à jour.');
        this.loadUsers(); // resynchronise le toggle si le backend a refusé le changement
      },
    });
  }

  private replaceUser(updated: User): void {
    this.users.update((list) => list.map((u) => (u.id === updated.id ? updated : u)));
  }

  private loadUsers(): void {
    this.userService.list().subscribe({
      next: (users) => {
        this.users.set(users);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
