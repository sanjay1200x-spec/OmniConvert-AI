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
  localStorage.removeItem(USER_KEY);
}
