export interface LoginRequest {
  readonly email: string;
  readonly password: string;
}

export interface AntiforgeryTokenResponse {
  readonly requestToken: string;
  readonly headerName: string;
}

export interface UserProfile {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly roles: readonly string[];
}

export interface CurrentUser extends UserProfile {
  readonly capabilities: readonly string[];
}
