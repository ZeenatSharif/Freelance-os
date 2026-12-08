

import { useState } from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
} from "firebase/auth";
import { auth } from "../firebase";

export default function Login() {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      if (mode === "signup") {
        const result = await createUserWithEmailAndPassword(
          auth,
          email,
          password
        );

        await updateProfile(result.user, {
          displayName: name,
        });

        setMessage("Account created successfully!");
      } else if (mode === "login") {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        await sendPasswordResetEmail(auth, email);
        setMessage("Password reset email sent. Check your inbox.");
      }
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "#FDF5ED",
      fontFamily: "Outfit, sans-serif",
      padding: "20px"
    }}>
      <div style={{
        background: "white",
        padding: "40px",
        borderRadius: "16px",
        border: "1px solid #EAE0D5",
        width: "100%",
        maxWidth: "380px",
        textAlign: "center"
      }}>
        <h2 style={{ margin: 0 }}>
          Freelance<span style={{ color: "#E85D2A" }}>OS</span>
        </h2>

        <p style={{ color: "#888", fontSize: "13px" }}>
          {mode === "login"
            ? "Sign in to your workspace"
            : mode === "signup"
            ? "Create your account"
            : "Reset your password"}
        </p>

        <form onSubmit={handleSubmit}>
          {mode === "signup" && (
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your Name"
              required
              style={inputStyle}
            />
          )}

          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email Address"
            required
            style={inputStyle}
          />

          {mode !== "forgot" && (
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (at least 6 characters)"
              minLength={6}
              required
              style={inputStyle}
            />
          )}

          {message && (
            <p style={{ color: "#E85D2A", fontSize: "12px" }}>
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              ...inputStyle,
              background: "#121214",
              color: "white",
              cursor: "pointer",
              fontWeight: 600
            }}
          >
            {loading
              ? "Please wait..."
              : mode === "login"
              ? "Login"
              : mode === "signup"
              ? "Create Account"
              : "Send Reset Email"}
          </button>
        </form>

        {mode === "login" && (
          <>
            <p>
              <button onClick={() => {
                setMode("forgot");
                setMessage("");
              }} style={linkStyle}>
                Forgot Password?
              </button>
            </p>

            <p style={{ fontSize: "13px" }}>
              Don't have an account?{" "}
              <button onClick={() => {
                setMode("signup");
                setMessage("");
              }} style={linkStyle}>
                Sign Up
              </button>
            </p>
          </>
        )}

        {mode !== "login" && (
          <p style={{ fontSize: "13px" }}>
            Already have an account?{" "}
            <button onClick={() => {
              setMode("login");
              setMessage("");
            }} style={linkStyle}>
              Login
            </button>
          </p>
        )}
      </div>
    </div>
  );
}

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "12px",
  marginTop: "12px",
  borderRadius: "8px",
  border: "1px solid #ddd"
};

const linkStyle = {
  background: "none",
  border: "none",
  color: "#E85D2A",
  cursor: "pointer",
  fontWeight: 600
};
