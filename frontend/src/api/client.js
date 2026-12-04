import { mockRequest } from "../mock/mockServer.js";

const BASE_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
// Mặc định dùng dữ liệu giả; đặt VITE_USE_MOCK=false trong .env để gọi backend thật
const USE_MOCK = import.meta.env.VITE_USE_MOCK !== "false";

let authToken = null;
let onUnauthorized = null;
export const setAuthToken = (token) => {
  authToken = token;
};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

export async function request(path, { method = "GET", body } = {}) {
  if (USE_MOCK) return mockRequest(path, { method, body });
  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Không kết nối được máy chủ. Kiểm tra mạng hoặc thử lại sau.");
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    if (res.status === 401 && authToken && onUnauthorized) onUnauthorized();
    // FastAPI 422 mặc định trả detail là mảng
    const detail = Array.isArray(err.detail) ? err.detail.map((d) => d.msg).join("; ") : err.detail;
    const error = new Error(
      detail ?? (res.status === 403 ? "Bạn không có quyền thực hiện thao tác này." : `Lỗi ${res.status}`)
    );
    error.status = res.status;
    throw error;
  }
  return res.status === 204 ? null : res.json();
}

// Đọc response dạng chữ chạy dần (lời giải AI). onText nhận toàn bộ chữ đã có sau mỗi đoạn.
// Chế độ mock không có luồng: trả false để nơi gọi dùng cách thường.
export async function streamText(path, onText) {
  if (USE_MOCK) return false;
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
  });
  if (!res.ok || !res.body) throw new Error(`Lỗi ${res.status}`);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    text += decoder.decode(value, { stream: true });
    onText(text);
  }
  return true;
}
