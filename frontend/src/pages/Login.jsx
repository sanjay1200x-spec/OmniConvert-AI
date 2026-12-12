
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { hashPassword } from "../utils.js";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();

    let user = null;
    try {
      user = JSON.parse(localStorage.getItem("omniUser") || "null");
    } catch {
      user = null;
    }

    try {
      const passwordHash = await hashPassword(password);
      if (
        user &&
        user.email === email.trim().toLowerCase() &&
        user.passwordHash === passwordHash
      ) {
        localStorage.setItem("omniLoggedIn", "true");
        navigate("/dashboard");
      } else {
        alert("Invalid email or password. Please signup first.");
      }
    } catch (error) {
      alert(error.message || "Unable to log in.");
    }
  };

  return (
    <main className="tool-page">
      <h1>Welcome Back</h1>
      <p>Login to OmniConvert AI</p>

      <form onSubmit={handleLogin}>
        <input
          type="email"
          placeholder="Email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <button type="submit">Login</button>
      </form>

      <p>Don't have an account? <Link to="/signup">Sign Up</Link></p>
      <Link to="/">← Home</Link>
    </main>
  );
}
