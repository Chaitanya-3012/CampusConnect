const baseUrl = (process.argv[2] || process.env.VITE_API_URL || "").replace(
  /\/+$/,
  "",
);
if (!baseUrl)
  throw new Error(
    "Pass the Render URL as the first argument or set VITE_API_URL.",
  );

const failures = [];
const check = (name, ok, detail) => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures.push(name);
};

const healthResponse = await fetch(`${baseUrl}/`, { cache: "no-store" });
const health = await healthResponse.json().catch(() => ({}));
check(
  "HTTPS health endpoint",
  healthResponse.ok && new URL(baseUrl).protocol === "https:",
  `HTTP ${healthResponse.status}`,
);
check(
  "health advertises expected API",
  Array.isArray(health.endpoints) &&
    ["/api/users", "/api/events", "/api/registrations"].every((route) =>
      health.endpoints.includes(route),
    ),
);

for (const route of ["/api/users", "/api/events", "/api/registrations"]) {
  const response = await fetch(`${baseUrl}${route}`, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  const data = await response.json().catch(() => null);
  check(
    `GET ${route}`,
    response.ok && Array.isArray(data),
    `HTTP ${response.status}${Array.isArray(data) ? `, ${data.length} rows` : ""}`,
  );
}

// Both IDs are guaranteed not to exist. The atomic RPC must reject the request
// before inserting anything; this safely verifies that the deployed RPC exists.
const rpcProbe = await fetch(`${baseUrl}/api/registrations`, {
  method: "POST",
  headers: { Accept: "application/json", "Content-Type": "application/json" },
  body: JSON.stringify({
    user_id: "00000000-0000-0000-0000-000000000000",
    event_id: "00000000-0000-0000-0000-000000000000",
  }),
});
const rpcResult = await rpcProbe.json().catch(() => ({}));
check(
  "atomic registration RPC readiness",
  rpcProbe.status === 404 && /event not found/i.test(rpcResult.error || ""),
  `HTTP ${rpcProbe.status}${rpcResult.error ? `, ${rpcResult.error}` : ""}`,
);

const preflight = await fetch(`${baseUrl}/api/events`, {
  method: "OPTIONS",
  headers: {
    Origin: "https://campusconnect.vercel.app",
    "Access-Control-Request-Method": "PATCH",
    "Access-Control-Request-Headers": "content-type",
  },
});
const methods = preflight.headers.get("access-control-allow-methods") || "";
const allowedHeaders =
  preflight.headers.get("access-control-allow-headers") || "";
check(
  "CORS preflight",
  preflight.ok &&
    (preflight.headers.get("access-control-allow-origin") === "*" ||
      preflight.headers.get("access-control-allow-origin") ===
        "https://campusconnect.vercel.app") &&
    methods.includes("PATCH") &&
    allowedHeaders.toLowerCase().includes("content-type"),
  `HTTP ${preflight.status}`,
);

if (failures.length) process.exitCode = 1;
