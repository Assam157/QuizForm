 const API_BASE_URL =
  "https://ascent-halt-glorify.ngrok-free.dev";

export async function apiFetch(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",

      // Required for ngrok browser interstitial
      "ngrok-skip-browser-warning": "true",

      // Keep any existing headers
      ...(options.headers || {}),
    },
  });

  // Don't blindly call response.json()
  // This gives a useful error if ngrok returns HTML.
  const contentType = response.headers.get("content-type") || "";
  const text = await response.text();

  if (!response.ok) {
    throw new Error(
      `API ${response.status}: ${text.substring(0, 300)}`
    );
  }

  if (!contentType.includes("application/json")) {
    throw new Error(
      `Expected JSON but received ${contentType}: ${text.substring(0, 300)}`
    );
  }

  return JSON.parse(text);
}
