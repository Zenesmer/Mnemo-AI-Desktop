
import { Navigate, Outlet } from "react-router-dom";
import { useEffect, useState } from "react";

export default function RequireAuth() {
  const [authenticated, setAuthenticated] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem("mnemo_token");

    if (!token) {
      setAuthenticated(false);
      return;
    }

    let cancelled = false;

    async function verifySession() {
      try {
        const response = await fetch(
          "http://127.0.0.1:8000/api/auth/me",
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (!response.ok) {
          localStorage.removeItem("mnemo_token");
          localStorage.removeItem("mnemo_user");

          if (!cancelled) {
            setAuthenticated(false);
          }

          return;
        }

        const user = await response.json();

        localStorage.setItem("mnemo_user", JSON.stringify(user));

        if (!cancelled) {
          setAuthenticated(true);
        }
      } catch {
        if (!cancelled) {
          setAuthenticated(false);
        }
      }
    }

    verifySession();

    return () => {
      cancelled = true;
    };
  }, []);

  if (authenticated === null) {
    return <p>Checking authentication...</p>;
  }

  return authenticated ? (
    <Outlet />
  ) : (
    <Navigate to="/login" replace />
  );
}
