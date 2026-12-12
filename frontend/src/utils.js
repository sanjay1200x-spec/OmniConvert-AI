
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
