import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { User, UserRole } from '@core/models/user.model';

export interface CreateUserDto {
  username: string;
  email?: string;
  password: string;
  fullName: string;
  role: UserRole;
}

export interface UpdateUserDto {
  username?: string;
  fullName?: string;
  role?: UserRole;
  active?: boolean;
}

/** CDC 4.3 : gestion des comptes utilisateurs, réservée au rôle ADMIN côté serveur */
@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly api = inject(ApiService);

  list(): Observable<User[]> {
    return this.api.get<User[]>('users');
  }

  create(dto: CreateUserDto): Observable<User> {
    return this.api.post<User>('users', dto);
  }

  update(id: string, dto: UpdateUserDto): Observable<User> {
    return this.api.patch<User>(`users/${id}`, dto);
  }
}
