const key = 'agrinexus_token';

export function sessionToken() {
  return sessionStorage.getItem(key) || localStorage.getItem(key);
}

export function clearSession() {
  sessionStorage.removeItem(key);
  localStorage.removeItem(key);
  localStorage.removeItem('agrinexus_user_session');
}

export function storeSession(token: string, remember: boolean) {
  clearSession();
  (remember ? localStorage : sessionStorage).setItem(key, token);
}
