import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { DevOverview } from "./DevOverview.jsx";

function App() {
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem("theme");
    if (saved) return saved === "dark";
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);
  return (
    <>
      <header className="bar">
        <span className="brand"><span className="logo" aria-hidden="true" />Orbit <em>docs</em></span>
        <button type="button" className="theme" onClick={() => setDark(!dark)} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}>
          {dark ? "☀ Light" : "☾ Dark"}
        </button>
      </header>
      <main className="page"><DevOverview /></main>
      <footer className="foot">Design study. Orbit and every model, URL and name on this page are fictional. MIT licensed.</footer>
    </>
  );
}

createRoot(document.getElementById("root")).render(<App />);
