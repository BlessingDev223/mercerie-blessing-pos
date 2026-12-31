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
import {
  BackupService,
  BackupFile,
  BackupLocation,
  ExternalBackups,
} from '@core/services/backup.service';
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
  private readonly backupService = inject(BackupService);
  private readonly authService = inject(AuthService);

  readonly users = signal<User[]>([]);
  readonly loading = signal(true);
  readonly creating = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly displayedColumns = ['fullName', 'username', 'role', 'active'];
  readonly backups = signal<BackupFile[]>([]);
  readonly backupsLoading = signal(true);
  readonly external = signal<ExternalBackups>({ directory: null, available: false, backups: [] });
  readonly externalLoading = signal(true);
  readonly backupBusy = signal(false);
  readonly backupMessage = signal<string | null>(null);

  private readonly desktopApi = (
    window as unknown as {
      desktopApi?: { chooseBackupDirectory?: () => Promise<string | null> };
    }
  ).desktopApi;

  readonly createForm = this.fb.nonNullable.group({
    fullName: ['', Validators.required],
    username: ['', [Validators.required, Validators.pattern(/^[a-zA-Z0-9._-]{3,30}$/)]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    role: ['CASHIER' as UserRole, Validators.required],
  });

  ngOnInit(): void {
    this.loadUsers();
    this.loadBackups();
    this.loadExternalBackups();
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

  loadBackups(): void {
    this.backupsLoading.set(true);
    this.backupService.list().subscribe({
      next: (backups) => {
        this.backups.set(backups);
        this.backupsLoading.set(false);
      },
      error: () => this.backupsLoading.set(false),
    });
  }

  loadExternalBackups(): void {
    this.externalLoading.set(true);
    this.backupService.listExternal().subscribe({
      next: (external) => {
        this.external.set(external);
        this.externalLoading.set(false);
      },
      error: () => this.externalLoading.set(false),
    });
  }

  runBackup(): void {
    this.backupBusy.set(true);
    this.backupMessage.set(null);
    this.backupService.run().subscribe({
      next: (backup) => {
        this.backupBusy.set(false);
        let message = `Sauvegarde créée : ${backup.fileName}`;
        if (backup.externalDirectory) {
          message += backup.externalCopied
            ? ' — copiée vers le dossier externe.'
            : ` — copie externe non effectuée${backup.externalWarning ? ' : ' + backup.externalWarning : ''}`;
        } else {
          message += '.';
        }
        this.backupMessage.set(message);
        this.loadBackups();
        this.loadExternalBackups();
      },
      error: (err) => {
        this.backupBusy.set(false);
        this.backupMessage.set(err?.error?.message ?? 'Erreur lors de la sauvegarde.');
      },
    });
  }

  async chooseExternalDirectory(): Promise<void> {
    if (this.backupBusy()) return;
    let directory: string | null = null;
    try {
      directory = this.desktopApi?.chooseBackupDirectory
        ? await this.desktopApi.chooseBackupDirectory()
        : window.prompt('Chemin absolu du dossier de sauvegarde externe :');
    } catch {
      this.backupMessage.set('Impossible d’ouvrir le sélecteur de dossier.');
      return;
    }
    if (!directory) return;
    this.applyExternalDirectory(directory);
  }

  private applyExternalDirectory(directory: string): void {
    this.backupBusy.set(true);
    this.backupMessage.set(null);
    this.backupService.setExternalDirectory(directory).subscribe({
      next: (result) => {
        this.backupBusy.set(false);
        let message = `Dossier externe enregistré : ${result.directory} — ${result.copiedCount} sauvegarde(s) copiée(s).`;
        if (result.warning) message += ` Avertissement : ${result.warning}`;
        this.backupMessage.set(message);
        this.loadBackups();
        this.loadExternalBackups();
      },
      error: (err) => {
        this.backupBusy.set(false);
        this.backupMessage.set(err?.error?.message ?? 'Erreur lors de l’enregistrement du dossier externe.');
      },
    });
  }

  clearExternalDirectory(): void {
    if (!confirm('Retirer le dossier de sauvegarde externe ? Les fichiers déjà copiés ne seront pas supprimés.')) {
      return;
    }
    this.backupBusy.set(true);
    this.backupMessage.set(null);
    this.backupService.clearExternalDirectory().subscribe({
      next: () => {
        this.backupBusy.set(false);
        this.backupMessage.set('Dossier de sauvegarde externe retiré.');
        this.loadExternalBackups();
      },
      error: (err) => {
        this.backupBusy.set(false);
        this.backupMessage.set(err?.error?.message ?? 'Erreur lors du retrait du dossier externe.');
      },
    });
  }

  restoreBackup(backup: BackupFile, location: BackupLocation = 'local'): void {
    const origin = location === 'external' ? 'externe' : 'locale';
    if (
      !confirm(
        `Restaurer la sauvegarde ${origin} ${backup.fileName} ? La base actuelle sera remplacée au prochain démarrage de l'application.`,
      )
    ) {
      return;
    }
    this.backupBusy.set(true);
    this.backupMessage.set(null);
    this.backupService.restore(backup.fileName, location).subscribe({
      next: (result) => {
        this.backupBusy.set(false);
        this.backupMessage.set(result.message);
      },
      error: (err) => {
        this.backupBusy.set(false);
        this.backupMessage.set(err?.error?.message ?? 'Erreur lors de la restauration.');
      },
    });
  }

  deleteBackup(backup: BackupFile, location: BackupLocation = 'local'): void {
    const origin = location === 'external' ? 'externe' : 'locale';
    if (!confirm(`Supprimer définitivement la sauvegarde ${origin} ${backup.fileName} ?`)) {
      return;
    }
    this.backupBusy.set(true);
    this.backupMessage.set(null);
    this.backupService.remove(backup.fileName, location).subscribe({
      next: () => {
        this.backupBusy.set(false);
        this.backupMessage.set(`Sauvegarde supprimée : ${backup.fileName}`);
        if (location === 'external') {
          this.loadExternalBackups();
        } else {
          this.loadBackups();
        }
      },
      error: (err) => {
        this.backupBusy.set(false);
        this.backupMessage.set(err?.error?.message ?? 'Erreur lors de la suppression.');
      },
    });
  }

  formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} o`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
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
