export type UserRole = 'ADMIN' | 'CASHIER';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  active: boolean;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export interface LoginDto {
  email: string;
  password: string;
}


export interface ChangePasswordDto {
  currentPassword: string;
  newPassword: string;
}
