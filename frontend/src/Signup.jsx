
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

export default function Signup() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();

  const handleSignup = (e) => {
    e.preventDefault();

    const user = { name, email, password };

    localStorage.setItem("omniUser", JSON.stringify(user));

    alert("Account created successfully!");
    navigate("/login");
  };

  return (
    <main className="tool-page">
      <h1>Create Account</h1>
      <p>Join OmniConvert AI</p>

      <form onSubmit={handleSignup}>
        <input
          type="text"
          placeholder="Full Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <input
          type="email"
          placeholder="Email Address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <input
          type="password"
          placeholder="Password (minimum 6 characters)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={6}
          required
        />

        <button type="submit">Create Account</button>
      </form>

      <p>Already registered? <Link to="/login">Login</Link></p>
      <Link to="/">← Home</Link>
    </main>
  );
}
