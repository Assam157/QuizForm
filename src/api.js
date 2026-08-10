 const API_BASE_URL =
  "https://ascent-halt-glorify.ngrok-free.dev";

export async function apiFetch(path, options = {}) {
  const isFormData = options.body instanceof FormData;

  return fetch(`${API_BASE_URL}${path}`, {
    ...options,

    headers: {
      ...(isFormData
        ? {}
        : {
            "Content-Type": "application/json",
          }),

      ...(options.headers || {}),
    },
  });
}
