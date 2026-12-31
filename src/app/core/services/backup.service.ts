import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';

export interface BackupFile {
  fileName: string;
  size: number;
  createdAt: string;
}

export interface ManualBackupResult extends BackupFile {
  externalDirectory: string | null;
  externalCopied: boolean;
  externalWarning?: string;
}

export interface ExternalBackups {
  directory: string | null;
  available: boolean;
  backups: BackupFile[];
}

export interface SetExternalDirectoryResult {
  directory: string;
  copiedCount: number;
  warning?: string;
}

export type BackupLocation = 'local' | 'external';

@Injectable({ providedIn: 'root' })
export class BackupService {
  private readonly api = inject(ApiService);

  list(): Observable<BackupFile[]> {
    return this.api.get<BackupFile[]>('backups');
  }

  listExternal(): Observable<ExternalBackups> {
    return this.api.get<ExternalBackups>('backups/external');
  }

  setExternalDirectory(directory: string): Observable<SetExternalDirectoryResult> {
    return this.api.put<SetExternalDirectoryResult>('backups/external-dir', { directory });
  }

  clearExternalDirectory(): Observable<{ cleared: boolean }> {
    return this.api.delete<{ cleared: boolean }>('backups/external-dir');
  }

  run(): Observable<ManualBackupResult> {
    return this.api.post<ManualBackupResult>('backups/run', {});
  }

  restore(fileName: string, location: BackupLocation = 'local'): Observable<{ message: string; fileName: string }> {
    return this.api.post<{ message: string; fileName: string }>('backups/restore', {
      fileName,
      location,
    });
  }

  remove(fileName: string, location: BackupLocation = 'local'): Observable<{ deleted: boolean; fileName: string }> {
    const encoded = encodeURIComponent(fileName);
    return this.api.delete<{ deleted: boolean; fileName: string }>(
      location === 'external' ? `backups/external/${encoded}` : `backups/${encoded}`,
    );
  }
}
