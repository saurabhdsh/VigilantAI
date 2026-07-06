const API = import.meta.env.VITE_API_BASE || "";

export function getToken() {
  const t = localStorage.getItem("token");
  return t ? t.trim() : null;
}

/**
 * Authenticated API helper. Trims Bearer token, forwards Authorization on same-origin + nginx proxy.
 * On 401 (except failed /auth/login), clears stale token and sends user to login — fixes invalid JWT loops.
 */
export async function api(path, opts = {}) {
  const token = getToken();
  const headers = { ...(opts.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(`${API}${path}`, { ...opts, headers });
  if (!r.ok) {
    let body = await r.text();
    let message = body;
    try {
      const j = JSON.parse(body);
      message = typeof j.detail === "string" ? j.detail : JSON.stringify(j.detail ?? j);
    } catch {
      /* plain text */
    }
    const isLogin = path.includes("/auth/login");
    if (r.status === 401 && !isLogin) {
      localStorage.removeItem("token");
      const onLogin = window.location.pathname === "/login" || window.location.pathname.endsWith("/login");
      if (!onLogin) {
        window.location.assign("/login");
      }
    }
    throw new Error(message || r.statusText);
  }
  const ct = r.headers.get("content-type") || "";
  if (ct.includes("text/html")) {
    throw new Error("API request returned HTML — start the backend or rebuild the web proxy (see README).");
  }
  if (ct.includes("application/json")) return r.json();
  return r.text();
}
