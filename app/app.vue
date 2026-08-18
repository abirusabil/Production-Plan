<template>
  <div class="app">
    <header class="topbar">
      <strong>Production Plan</strong>
      <nav>
        <NuxtLink to="/">Proses</NuxtLink>
        <NuxtLink to="/history">History</NuxtLink>
      </nav>
    </header>
    <main class="container">
      <NuxtPage />
    </main>
  </div>
</template>

<style>
:root {
  --border: #d9dee5;
  --muted: #6b7280;
  --accent: #2563eb;
  --bg-soft: #f8fafc;
  --ok: #047857;
  --err: #b91c1c;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
  color: #111827;
}
.topbar {
  display: flex;
  align-items: center;
  gap: 1.5rem;
  padding: 0.9rem 1.25rem;
  border-bottom: 1px solid var(--border);
}
.topbar nav { display: flex; gap: 1rem; }
.topbar a { color: var(--accent); text-decoration: none; }
.topbar a.router-link-active { font-weight: 600; text-decoration: underline; }
.container { max-width: 860px; margin: 0 auto; padding: 1.5rem 1.25rem; }
table { border-collapse: collapse; width: 100%; }
th, td { border: 1px solid var(--border); padding: 0.5rem 0.65rem; text-align: right; }
th:first-child, td:first-child { text-align: left; }
button {
  background: var(--accent); color: #fff; border: 0; border-radius: 6px;
  padding: 0.55rem 1rem; font-size: 1rem; cursor: pointer;
}
button:disabled { opacity: 0.5; cursor: not-allowed; }
input[type="number"] { width: 5rem; padding: 0.35rem; }
.card { border: 1px solid var(--border); border-radius: 8px; padding: 1rem; }
.muted { color: var(--muted); }
.state-ok { color: var(--ok); }
.state-err { color: var(--err); }
</style>
