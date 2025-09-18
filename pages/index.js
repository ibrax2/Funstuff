import { useState } from "react";
import { useRouter } from "next/router";

export default function Home() {
  const [name, setName] = useState("");
  const router = useRouter();

  async function newGame() {
    if (!name?.trim()) return alert("Please enter your name to start the game");
    const res = await fetch("/api/game", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ hostName: name }),
    });
    const data = await res.json();
    // persist the returned player so the host doesn't need to join again
    if (data.player) {
      try {
        localStorage.setItem("player-" + data.id, JSON.stringify(data.player));
      } catch (e) {}
    }
    router.push("/game/" + data.id);
  }

  return (
    <div className="container">
      <div className="title-page card">
        <h1 style={{ fontSize: 44 }}>The Game</h1>
        <p>Our Game My Love.</p>

        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <input
            placeholder="Your display name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{
              padding: 10,
              borderRadius: 8,
              border: "1px solid #ffd7ec",
            }}
          />
          <button className="btn" onClick={newGame}>
            New Game
          </button>
        </div>

        <p style={{ marginTop: 12 }}>
          Or join an existing game by pasting its link:
        </p>
        <JoinForm />
      </div>
      {/* global hearts rendered by _app.js */}
    </div>
  );
}

function JoinForm() {
  const [url, setUrl] = useState("");
  const router = useRouter();
  function join() {
    const raw = (url || "").trim();
    if (!raw) return alert("Enter a game id or paste the game link");
    // If it's a full URL, extract the pathname; if it's a path (/game/abc) or just id, handle it
    let id = raw;
    try {
      if (raw.startsWith("http://") || raw.startsWith("https://")) {
        const parts = new URL(raw);
        id = parts.pathname.split("/").filter(Boolean).pop();
      } else if (raw.includes("/")) {
        // path-like input
        id = raw.split("/").filter(Boolean).pop();
      }
    } catch (e) {
      // fallback: treat whole input as id
    }
    if (!id) return alert("Couldn't find a game id in that input");
    router.push("/game/" + id);
  }
  return (
    <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
      <input
        placeholder="https://.../game/abc123"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
      />
      <button className="btn ghost" onClick={join}>
        Join
      </button>
    </div>
  );
}
