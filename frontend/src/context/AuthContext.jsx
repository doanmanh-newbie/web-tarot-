import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { setAuthToken, setUnauthorizedHandler } from "../api/client.js";
import { login as apiLogin, register } from "../api/auth.js";

const AuthContext = createContext(null);

// Không có màn đăng nhập. Nếu .env đặt VITE_DEMO_EMAIL/PASSWORD (chạy local, vào trang admin) thì dùng
// tài khoản đó. Nếu không (bản deploy công khai): mỗi trình duyệt tự tạo một tài khoản khách riêng, lưu ở
// localStorage — để khách không thấy lịch sử của nhau và không dùng chung giới hạn lượt rút mỗi ngày.
const GUEST_KEY = "tarot_guest_account";

function getCredentials() {
  const { VITE_DEMO_EMAIL: email, VITE_DEMO_PASSWORD: password } = import.meta.env;
  if (email && password) return { email, password };
  try {
    const saved = JSON.parse(localStorage.getItem(GUEST_KEY));
    if (saved?.email && saved?.password) return saved;
  } catch {
    // dữ liệu hỏng: tạo tài khoản mới
  }
  const id = crypto.randomUUID();
  const guest = { email: `guest-${id}@tarotweb.app`, password: crypto.randomUUID() };
  localStorage.setItem(GUEST_KEY, JSON.stringify(guest));
  return guest;
}

async function demoLogin() {
  const { email: DEMO_EMAIL, password: DEMO_PASSWORD } = getCredentials();
  try {
    return await apiLogin(DEMO_EMAIL, DEMO_PASSWORD);
  } catch (err) {
    if (err.status !== 401) throw err;
    // Lần đầu chạy: tài khoản demo chưa có thì tạo rồi đăng nhập lại
    await register(DEMO_EMAIL, DEMO_PASSWORD).catch((e) => {
      if (e.status !== 409) throw e;
    });
    return apiLogin(DEMO_EMAIL, DEMO_PASSWORD);
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // { id, email, role }
  const [error, setError] = useState("");

  const connect = useCallback(() => {
    setError("");
    setUser(null);
    setAuthToken(null);
    demoLogin()
      .then((res) => {
        setAuthToken(res.access_token);
        setUser(res.user);
      })
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    connect();
    // Token hết hạn (401): đăng nhập ngầm lại
    setUnauthorizedHandler(connect);
    return () => setUnauthorizedHandler(null);
  }, [connect]);

  return <AuthContext.Provider value={{ user, error, retry: connect }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
