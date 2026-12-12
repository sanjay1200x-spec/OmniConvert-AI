
export function saveActivity(name, details = "") {
  let history = [];

  try {
    history = JSON.parse(localStorage.getItem("omniHistory") || "[]");
  } catch {
    history = [];
  }

  history.unshift({
    name,
    details,
    date: new Date().toLocaleString(),
  });

  localStorage.setItem("omniHistory", JSON.stringify(history.slice(0, 50)));
}

export async function hashPassword(password) {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Secure account storage is not available in this browser.");
  }

  const encoded = new TextEncoder().encode(password);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
