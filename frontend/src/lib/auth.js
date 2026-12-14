// Demo-only auth helpers. No passwords are ever stored — localStorage keeps
// a display profile and preferences only. This is NOT production authentication.

const USER_KEY = 'oc_demo_user';

export function getUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveDemoUser({ name, email }) {
  const user = {
    name: String(name || '').trim(),
    email: String(email || '').trim(),
    demo: true,
    createdAt: new Date().toISOString()
  };
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  return user;
}

export function logout() {
  // Demo auth keeps no secrets, but history/settings/transcripts ARE user data:
  // on a shared browser the next profile must not inherit them. Clear every
  // app key (all namespaced oc_*) except device-level voice preferences.
  try {
    const keep = new Set(['oc_voice_settings']);
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('oc_') && !keep.has(k)) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {
    localStorage.removeItem(USER_KEY);
  }
}
