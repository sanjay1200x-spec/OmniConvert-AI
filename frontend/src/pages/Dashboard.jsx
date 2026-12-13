
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const tools = [
  { name: "PDF Tools", desc: "Merge, split and manage PDF files", icon: "📄", path: "/pdf-tools", color: "blue" },
  { name: "Image Tools", desc: "Edit and convert your images", icon: "🖼️", path: "/image-tools", color: "pink" },
  { name: "Audio Tools", desc: "Convert and manage audio files", icon: "🎧", path: "/audio-tools", color: "purple" },
  { name: "Video Tools", desc: "Convert and manage video files", icon: "🎬", path: "/video-tools", color: "orange" },
  { name: "AI Image Enhancer", desc: "Improve image quality with AI", icon: "✨", path: "/enhancer", color: "green" },
  { name: "AI Writing Tools", desc: "Generate and improve your writing", icon: "✍️", path: "/writing-tools", color: "yellow" },
];

export default function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    const loggedIn = localStorage.getItem("omniLoggedIn");
    const savedUser = JSON.parse(localStorage.getItem("omniUser") || "null");

    if (loggedIn !== "true") {
      navigate("/login");
      return;
    }

    setUser(savedUser);

    try {
      const savedHistory = JSON.parse(localStorage.getItem("omniHistory") || "[]");
      setHistory(Array.isArray(savedHistory) ? savedHistory : []);
    } catch {
      setHistory([]);
    }
  }, [navigate]);

  const logout = () => {
    localStorage.removeItem("omniLoggedIn");
    navigate("/login");
  };

  const firstName = user?.name?.split(" ")[0] || "User";

  return (
    <div className="min-h-screen bg-[#080b16] text-white flex">
      {/* Sidebar */}
      <aside className="hidden md:flex w-64 flex-col border-r border-white/10 bg-[#0d1120] p-6">
        <Link to="/" className="text-2xl font-bold tracking-tight">
          Omni<span className="text-violet-400">Convert</span>
          <span className="text-violet-400"> AI</span>
        </Link>

        <p className="text-xs text-gray-500 mt-2 mb-10">SMART DIGITAL WORKSPACE</p>

        <p className="text-xs uppercase tracking-widest text-gray-500 mb-4">Workspace</p>

        <nav className="space-y-2">
          <Link to="/dashboard" className="flex items-center gap-3 rounded-xl bg-violet-600/20 text-violet-300 px-4 py-3">
            <span>▦</span> Dashboard
          </Link>
          <Link to="/" className="flex items-center gap-3 rounded-xl text-gray-400 hover:bg-white/5 px-4 py-3">
            <span>⌂</span> Home
          </Link>
        </nav>

        <p className="text-xs uppercase tracking-widest text-gray-500 mt-10 mb-4">Tools</p>

        <nav className="space-y-2">
          {tools.map((tool) => (
            <Link key={tool.path} to={tool.path}
              className="flex items-center gap-3 rounded-xl px-4 py-3 text-gray-400 hover:text-white hover:bg-white/5 transition">
              <span>{tool.icon}</span>
              <span className="text-sm">{tool.name}</span>
            </Link>
          ))}
        </nav>

        <div className="mt-auto pt-8">
          <button onClick={logout}
            className="w-full text-left rounded-xl px-4 py-3 text-red-400 hover:bg-red-500/10 transition">
            ↪ Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0">
        <header className="flex items-center justify-between gap-4 border-b border-white/10 px-5 md:px-10 py-5">
          <div>
            <h1 className="text-xl font-semibold">Dashboard</h1>
            <p className="text-sm text-gray-500">Your personal workspace</p>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block text-right">
              <p className="text-sm font-medium">{user?.name || "User"}</p>
              <p className="text-xs text-gray-500">{user?.email || "Welcome back"}</p>
            </div>
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center font-bold">
              {firstName.charAt(0).toUpperCase()}
            </div>
            <button onClick={logout} className="md:hidden text-sm text-red-400">Logout</button>
          </div>
        </header>

        <div className="p-5 md:p-10 max-w-7xl mx-auto">
          {/* Welcome */}
          <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-violet-700 via-indigo-700 to-blue-700 p-7 md:p-10 mb-8">
            <div className="absolute w-64 h-64 bg-white/10 rounded-full blur-3xl -right-10 -top-20" />
            <div className="relative z-10">
              <p className="text-violet-200 text-sm mb-3">WELCOME TO OMNICONVERT AI</p>
              <h2 className="text-3xl md:text-4xl font-bold mb-3">
                Hello, {firstName}! 👋
              </h2>
              <p className="text-blue-100 max-w-xl mb-6">
                Everything you need to convert, edit and enhance your files is in one place.
              </p>
              <Link to="/"
                className="inline-block bg-white text-indigo-700 font-semibold px-6 py-3 rounded-xl hover:bg-gray-100 transition">
                Explore Tools →
              </Link>
            </div>
          </section>

          {/* Stats */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
            <div className="rounded-2xl border border-white/10 bg-[#111729] p-5">
              <p className="text-gray-400 text-sm">Available Tools</p>
              <h3 className="text-3xl font-bold mt-3">06</h3>
              <p className="text-xs text-violet-400 mt-2">All in one workspace</p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#111729] p-5">
              <p className="text-gray-400 text-sm">Recent Activities</p>
              <h3 className="text-3xl font-bold mt-3">{history.length}</h3>
              <p className="text-xs text-blue-400 mt-2">Saved on this browser</p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#111729] p-5">
              <p className="text-gray-400 text-sm">Account Status</p>
              <h3 className="text-2xl font-bold mt-3 text-green-400">Active</h3>
              <p className="text-xs text-gray-500 mt-2">Welcome to your workspace</p>
            </div>
          </section>

          {/* Tools */}
          <section className="mb-10">
            <div className="flex justify-between items-center mb-5">
              <div>
                <h2 className="text-xl font-bold">Your Tools</h2>
                <p className="text-sm text-gray-500 mt-1">Choose a tool to get started</p>
              </div>
              <Link to="/" className="text-sm text-violet-400 hover:text-violet-300">View all →</Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {tools.map((tool) => (
                <Link key={tool.path} to={tool.path}
                  className="group rounded-2xl border border-white/10 bg-[#111729] p-6 hover:border-violet-500/60 hover:bg-[#171d32] transition duration-300">
                  <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center text-2xl mb-5 group-hover:scale-110 transition">
                    {tool.icon}
                  </div>
                  <h3 className="font-semibold text-lg mb-2">{tool.name}</h3>
                  <p className="text-sm text-gray-400">{tool.desc}</p>
                  <p className="text-violet-400 text-sm mt-5">Open Tool →</p>
                </Link>
              ))}
            </div>
          </section>

          {/* Recent Activity */}
          <section className="rounded-2xl border border-white/10 bg-[#111729] p-6">
            <div className="flex justify-between items-center mb-5">
              <div>
                <h2 className="text-xl font-bold">Recent Activity</h2>
                <p className="text-sm text-gray-500 mt-1">Your latest actions</p>
              </div>
              <button onClick={() => {
                localStorage.removeItem("omniHistory");
                setHistory([]);
              }} className="text-xs text-gray-400 hover:text-red-400">
                Clear History
              </button>
            </div>

            {history.length > 0 ? (
              <div className="space-y-3">
                {history.slice(0, 5).map((item, index) => (
                  <div key={index} className="flex items-center gap-4 border-b border-white/5 pb-3 last:border-0">
                    <div className="w-10 h-10 rounded-xl bg-violet-500/10 flex items-center justify-center">⚡</div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm">{item.name || "Activity"}</p>
                      <p className="text-xs text-gray-500 truncate">{item.details || "Completed activity"}</p>
                    </div>
                    <p className="text-xs text-gray-500">{item.date || ""}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-10">
                <div className="text-4xl mb-3">📂</div>
                <p className="font-medium">No activity yet</p>
                <p className="text-sm text-gray-500 mt-1">Your recent tool activity will appear here.</p>
              </div>
            )}
          </section>

          <footer className="text-center text-xs text-gray-600 mt-10">
            © {new Date().getFullYear()} OmniConvert AI. All rights reserved.
          </footer>
        </div>
      </main>
    </div>
  );
}
