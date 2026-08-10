// src/api.js

const API_BASE_URL =
  "https://ascent-halt-glorify.ngrok-free.dev";

export async function apiFetch(path, options = {}) {
  const isFormData =
    options.body instanceof FormData;

  const headers = {
    ...(isFormData
      ? {}
      : {
          "Content-Type": "application/json",
        }),

    // Keep any headers supplied by the component,
    // such as x-admin-key.
    ...(options.headers || {}),
  };

  const response = await fetch(
    `${API_BASE_URL}${path}`,
    {
      ...options,
      headers,
    }
  );

  const contentType =
    response.headers.get("content-type") || "";

  const text = await response.text();

  // Handle HTTP errors
  if (!response.ok) {
    throw new Error(
      `API ${response.status}: ${text.substring(
        0,
        500
      )}`
    );
  }

  // Make sure the backend actually returned JSON.
  // This prevents:
  // Unexpected token '<', "<!DOCTYPE..."
  if (!contentType.includes("application/json")) {
    throw new Error(
      `Expected JSON but received ${contentType}: ${text.substring(
        0,
        300
      )}`
    );
  }

  try {
    return JSON.parse(text);
  } catch (err) {
    throw new Error(
      `Invalid JSON response: ${text.substring(
        0,
        300
      )}`
    );
  }
}
