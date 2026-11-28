
import { useState } from "react";
import { motion } from "motion/react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "../services/api";
import "../styles/public-pages.css";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const isSignup = location.pathname === "/signup";

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setIsLoading(true);

    try {
      const data = await (isSignup ? api.register : api.login)({
        email: email.trim(),
        password,
      });

      // Save the JWT token and user information.
      localStorage.setItem("mnemo_token", data.access_token);
      localStorage.setItem("mnemo_user", JSON.stringify(data.user));

      setPassword("");

      // Registration returns an authenticated session, just like login.
      navigate("/dashboard", { replace: true });
    } catch (error) {
      setMessage(
        error.message ||
          "Could not connect to Mnemo AI. Check whether the backend is running."
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="login-page">
      <div className="landing-grid" aria-hidden="true" />
      <div className="landing-orb orb-one" aria-hidden="true" />
      <div className="landing-orb orb-two" aria-hidden="true" />

      <header className="login-nav">
        <Link to="/" className="landing-brand">
          <img className="landing-logo" src="/mnemo-logo.png" alt="" />
          <span>
            mnemo<span className="brand-ai">.ai</span>
          </span>
        </Link>

        <Link to="/" className="back-link">
          ← Back to home
        </Link>
      </header>

      <div className="login-layout">
        <motion.section
          className="login-welcome"
          initial={{ opacity: 0, x: -25 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.7 }}
        >
          <span className="section-label">
            YOUR SPACE TO THINK BIGGER
          </span>

          <h1>
            Pick up where{" "}
            <span className="gradient-text">curiosity</span> takes you.
          </h1>

          <p>
            Your notes, study tools, and learning journey — all in one
            thoughtfully designed space.
          </p>

          <div className="login-decoration">
            <motion.div
              className="decoration-ring ring-large"
              animate={{ rotate: 360 }}
              transition={{
                duration: 28,
                repeat: Infinity,
                ease: "linear",
              }}
            />

            <motion.div
              className="decoration-ring ring-small"
              animate={{ rotate: -360 }}
              transition={{
                duration: 20,
                repeat: Infinity,
                ease: "linear",
              }}
            />

            <motion.div
              className="decoration-core"
              animate={{ scale: [1, 1.08, 1] }}
              transition={{
                duration: 3,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              <img src="/mnemo-logo.png" alt="" className="decoration-logo" />
              <span aria-hidden="true">✧</span>
            </motion.div>
          </div>
        </motion.section>

        <motion.section
          className="login-card"
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.65, delay: 0.1 }}
        >
          <span className="login-card-overline">
            {isSignup ? "GET STARTED" : "WELCOME BACK"}
          </span>

          <h2>{isSignup ? "Create your account" : "Log in to Mnemo AI"}</h2>

          <p className="login-subtitle">
            {isSignup
              ? "Create an account to start your learning journey."
              : "Enter your details to continue your learning journey."}
          </p>

          <form onSubmit={handleSubmit} className="login-form">
            <label htmlFor="email">Email address</label>

            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />

            <div className="password-label-row">
              <label htmlFor="password">Password</label>
              {isSignup ? (
                <span className="coming-soon">At least 8 characters</span>
              ) : (
                <span className="coming-soon">Password recovery coming next</span>
              )}
            </div>

            <input
              id="password"
              type="password"
              autoComplete={isSignup ? "new-password" : "current-password"}
              placeholder={isSignup ? "Create a password" : "Enter your password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={isSignup ? 8 : undefined}
              maxLength={128}
              required
            />

            <button
              type="submit"
              className="button login-submit"
              disabled={isLoading}
            >
              {isLoading
                ? isSignup ? "Creating account..." : "Logging in..."
                : isSignup ? "Create account" : "Log in"}
            </button>
          </form>

          {message && (
            <p className="auth-notice" role="alert">
              {message}
            </p>
          )}

          <div className="login-divider">
            <span>YOUR STUDY SPACE</span>
          </div>

          <p className="login-back-note">
            {isSignup ? "Already have an account? " : "New to Mnemo AI? "}
            <Link to={isSignup ? "/login" : "/signup"}>
              {isSignup ? "Log in" : "Create an account"}
            </Link>
          </p>

          <Link to="/" className="login-home-link">
            Explore Mnemo AI →
          </Link>
        </motion.section>
      </div>
    </main>
  );
}
