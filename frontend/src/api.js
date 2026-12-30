const configuredUrl = import.meta.env.VITE_API_URL?.trim();
const API_URL = (
  configuredUrl || (import.meta.env.DEV ? "http://localhost:5000" : "")
).replace(/\/+$/, "");

export async function api(path, options = {}) {
  if (!API_URL) {
    throw new Error(
      "VITE_API_URL is missing. Set it to your Render backend origin in the Vercel project environment variables, then redeploy.",
    );
  }
  if (
    typeof window !== "undefined" &&
    window.location.protocol === "https:" &&
    !API_URL.startsWith("https://")
  ) {
    throw new Error(
      "The deployed frontend uses HTTPS, so VITE_API_URL must also use the HTTPS Render URL.",
    );
  }

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...options.headers,
      },
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new Error(
      `Can't reach the Flask API at ${API_URL}. Check that it is running and VITE_API_URL is correct.`,
    );
  }
  if (response.status === 204) return null;
  const raw = await response.text();
  let body;
  try {
    body = raw ? JSON.parse(raw) : {};
  } catch {
    throw new Error(
      `The Flask API returned a non-JSON response (${response.status}). Check the Render service URL and deployment logs.`,
    );
  }
  if (!response.ok)
    throw new Error(body.error || `Request failed (${response.status}).`);
  return body;
}
