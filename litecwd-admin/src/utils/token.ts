const TOKEN_KEY = 'litecwd_admin_token';

// token 存在 sessionStorage：关闭标签页即失效，缩小 XSS 窃取后的可利用窗口。
export function getAdminToken(): string | null {
  const current = sessionStorage.getItem(TOKEN_KEY);
  if (current) {
    return current;
  }
  // 一次性迁移历史 token，迁移后 localStorage 不再保留
  const legacy = localStorage.getItem(TOKEN_KEY);
  if (legacy) {
    sessionStorage.setItem(TOKEN_KEY, legacy);
    localStorage.removeItem(TOKEN_KEY);
    return legacy;
  }
  return null;
}

export function setAdminToken(token: string): void {
  sessionStorage.setItem(TOKEN_KEY, token);
  localStorage.removeItem(TOKEN_KEY);
}

export function clearAdminToken(): void {
  sessionStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
}
