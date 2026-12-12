
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { hashPassword } from "../utils.js";

export default function Signup() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();

  async function handleSignup(e) {
    e.preventDefault();

    if (!name.trim() || !email.trim() || password.length < 8) {
      alert("Enter your name and email, and use a password with at least 8 characters.");
      return;
    }

    try {
      const passwordHash = await hashPassword(password);
      localStorage.setItem(
        "omniUser",
        JSON.stringify({ name: name.trim(), email: email.trim().toLowerCase(), passwordHash })
      );

      alert("Account created successfully!");
      navigate("/login");
    } catch (error) {
      alert(error.message || "Unable to create the account.");
    }
  }

  return (
    <div className="auth-container">
      <form className="auth-form" onSubmit={handleSignup}>
        <h1>Create Account</h1>

        <input
          type="text"
          placeholder="Full Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <input
          type="email"
          placeholder="Email Address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <input
          type="password"
          placeholder="Password"
          minLength="8"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <button type="submit">Sign Up</button>

        <p>
          Already have an account? <Link to="/login">Login</Link>
        </p>
      </form>
    </div>
  );
}
