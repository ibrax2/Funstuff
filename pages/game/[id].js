import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/router";

function useInterval(cb, ms) {
  const ref = useRef(cb);
  useEffect(() => {
    ref.current = cb;
  }, [cb]);
  useEffect(() => {
    if (ms == null) return;
    const id = setInterval(() => ref.current(), ms);
    return () => clearInterval(id);
  }, [ms]);
}

export default function GamePage() {
  const router = useRouter();
  const { id } = router.query;
  const [game, setGame] = useState(null);
  const [name, setName] = useState("");
  const [player, setPlayer] = useState(null);
  const [qText, setQText] = useState("");
  const [answersDraft, setAnswersDraft] = useState({});

  async function fetchGame() {
    if (!id) return;
    try {
      const res = await fetch("/api/game/" + id);
      if (res.status === 404) {
        // game not found -> clear local player and go home
        try {
          localStorage.removeItem("player-" + id);
        } catch (e) {}
        router.replace("/");
        return;
      }
      if (!res.ok) {
        // other server error
        console.error("Failed to fetch game", res.status);
        router.replace("/");
        return;
      }
      const data = await res.json();
      setGame(data);
    } catch (e) {
      console.error("Network error fetching game", e);
      router.replace("/");
    }
  }

  useEffect(() => {
    // load stored player if present
    const stored =
      typeof window !== "undefined" && localStorage.getItem("player-" + id);
    if (stored) {
      try {
        const p = JSON.parse(stored);
        setPlayer(p);
        setName(p.name);
      } catch (e) {}
    }
    fetchGame();
  }, [id]);

  // when we get game, if we have a stored player but server doesn't show them, try to re-join
  useEffect(() => {
    if (!game || !player) return;
    const exists = game.players.find((p) => p.id === player.id);
    if (!exists) {
      // try to re-join using stored name (this will create a new server-side player)
      (async () => {
        const res = await fetch("/api/game/" + id + "?action=join", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name: player.name }),
        });
        const p = await res.json();
        // overwrite local player with server assigned id
        setPlayer(p);
        try {
          localStorage.setItem("player-" + id, JSON.stringify(p));
        } catch (e) {}
      })();
    }
  }, [game]);
  useInterval(fetchGame, 1500);

  // redirect clients when game ended
  useEffect(() => {
    if (game?.status === "ended") {
      try {
        localStorage.removeItem("player-" + id);
      } catch (e) {}
      router.push("/");
    }
  }, [game?.status]);

  async function doJoin() {
    if (!name?.trim()) return alert("Please enter your name to join");
    try {
      const res = await fetch("/api/game/" + id + "?action=join", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      const p = await res.json();
      if (res.status === 404) {
        // game gone
        try {
          localStorage.removeItem("player-" + id);
        } catch (e) {}
        return router.replace("/");
      }
      if (!res.ok) return alert(p.error || "Unable to join");
      setPlayer(p);
      // persist player locally so we don't re-ask
      try {
        localStorage.setItem("player-" + id, JSON.stringify(p));
      } catch (e) {}
      // refresh game immediately so the players list updates
      await fetchGame();
    } catch (e) {
      console.error("Join failed", e);
      router.replace("/");
    }
  }

  async function submit() {
    if (!player) return alert("Join first");
    if (!qText?.trim()) return;
    // ensure the player exists on the server (auto-rejoin if needed)
    if (game && !game.players.find((p) => p.id === player.id)) {
      // try to re-join using local name
      try {
        const jr = await fetch("/api/game/" + id + "?action=join", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name: player.name }),
        });
        const newp = await jr.json();
        if (jr.ok) {
          setPlayer(newp);
          try {
            localStorage.setItem("player-" + id, JSON.stringify(newp));
          } catch (e) {}
        }
        await fetchGame();
      } catch (e) {
        console.error("rejoin failed", e);
      }
    }
    const res = await fetch("/api/game/" + id + "?action=submit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ playerId: player.id, text: qText }),
    });
    const body = await res.json();
    if (!res.ok) {
      if (res.status === 409)
        return alert("You already submitted a question for this round");
      if (res.status === 404) {
        try {
          localStorage.removeItem("player-" + id);
        } catch (e) {}
        return router.replace("/");
      }
      return alert(body.error || "Unable to submit");
    }
    setQText("");
    await fetchGame();
  }

  // answersDraft is an object keyed by target player id -> answer text

  async function next() {
    try {
      const r = await fetch("/api/game/" + id + "?action=next", {
        method: "POST",
      });
      if (r.status === 404) {
        try {
          localStorage.removeItem("player-" + id);
        } catch (e) {}
        return router.replace("/");
      }
      await fetchGame();
    } catch (e) {
      console.error("Next failed", e);
      router.replace("/");
    }
  }

  async function end() {
    try {
      await fetch("/api/game/" + id + "?action=end", { method: "POST" });
    } catch (e) {
      console.error("End failed", e);
    }
    // do not only redirect this client; server status change will be picked up by pollers and they will redirect
    router.push("/");
  }

  if (!id) return <div className="container">Loading...</div>;

  // UI for different phases
  const phase = game?.status || "open";

  // compute submission counts
  const questionSubmitters = new Set(game?.submissions?.questions || []);
  const answerSubmitters = new Set(game?.submissions?.answers || []); // note: answers are keys like 'player:target'

  // counts per player
  const questionCount = (pid) => (questionSubmitters.has(pid) ? 1 : 0);
  const answerCount = (pid) => {
    // count how many answers this player has submitted this turn
    if (!game?.answers) return 0;
    return game.answers.filter((a) => a.playerId === pid).length;
  };

  return (
    <div className="container">
      <div className="topbar">
        <h2>The Game — Room({id})</h2>
        <div>
          <button className="end-btn" onClick={end}>
            End Game
          </button>
        </div>
      </div>

      <div className="card" style={{ marginTop: 12 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div>
            <strong>Status:</strong> <span className="status">{phase}</span>
          </div>
          <div className="players">
            {(game?.players || []).map((p) => (
              <div key={p.id} className="player-pill player-row">
                <div style={{ minWidth: 80 }}>{p.name}</div>
                {phase === "collecting" && (
                  <div
                    className={`badge ${questionCount(p.id) ? "pop" : ""}`}
                    title={
                      questionCount(p.id) ? "Submitted question" : "Not yet"
                    }
                  >
                    {questionCount(p.id) ? "✓" : "○"}
                  </div>
                )}
                {phase === "answering" && (
                  <div
                    className={`badge ${answerCount(p.id) > 0 ? "pop" : ""}`}
                    title={`${answerCount(p.id)} answers submitted`}
                  >
                    {answerCount(p.id)}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {!player && (
          <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
            <input
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button className="btn" onClick={doJoin}>
              Join
            </button>
          </div>
        )}

        {(player && phase === "collecting") || phase === "open" ? (
          <div className="stage collect-stage">
            <div style={{ width: "100%", maxWidth: 820 }}>
              <div className="question-input">
                <input
                  type="text"
                  placeholder="Ask a question about us..."
                  value={qText}
                  onChange={(e) => setQText(e.target.value)}
                />
                <button className="btn" onClick={submit}>
                  Submit
                </button>
              </div>
              <div
                style={{
                  marginTop: 12,
                  display: "flex",
                  justifyContent: "center",
                }}
              >
                <button
                  className="btn ghost"
                  onClick={async () => {
                    // If we're in collecting/open, force move to answering so players
                    // who didn't submit a question still can answer. Otherwise, proceed to next turn.
                    if (phase === "collecting") {
                      const r = await fetch(
                        "/api/game/" + id + "?action=start",
                        {
                          method: "POST",
                        }
                      );
                      const body = await r.json().catch(() => ({}));
                      if (!r.ok)
                        return alert(body.error || "Unable to start answering");
                      await fetchGame();
                    } else {
                      await next();
                    }
                  }}
                >
                  Start/Next Turn
                </button>
              </div>
              <div className="questions" style={{ marginTop: 18 }}>
                {(game?.questions || []).map((q, idx) => (
                  <div key={idx} className="question-item">
                    {q.text}{" "}
                    <div style={{ fontSize: 12, opacity: 0.7 }}>
                      —{" "}
                      {game.players.find((p) => p.id === q.playerId)?.name ||
                        "Unknown"}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {phase === "answering" && (
          <div style={{ marginTop: 12 }}>
            <h3>Answer the questions</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {(game?.questions || []).map((q, idx) => (
                <div key={idx} className="question-item">
                  <div style={{ fontWeight: 700 }}>{q.text}</div>
                  <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
                    <input
                      value={answersDraft[q.playerId] || ""}
                      onChange={(e) =>
                        setAnswersDraft((s) => ({
                          ...s,
                          [q.playerId]: e.target.value,
                        }))
                      }
                      placeholder="Type your answer"
                    />
                    <button
                      className="btn"
                      onClick={async () => {
                        if (!player) return alert("Join first");
                        const text = (answersDraft[q.playerId] || "").trim();
                        if (!text) return alert("Enter an answer");
                        const res = await fetch(
                          "/api/game/" + id + "?action=submit-answer",
                          {
                            method: "POST",
                            headers: { "content-type": "application/json" },
                            body: JSON.stringify({
                              playerId: player.id,
                              targetId: q.playerId,
                              text,
                            }),
                          }
                        );
                        const body = await res.json();
                        if (!res.ok)
                          return alert(body.error || "Unable to submit answer");
                        setAnswersDraft((s) => {
                          const c = { ...s };
                          delete c[q.playerId];
                          return c;
                        });
                        await fetchGame();
                      }}
                    >
                      Submit Answer
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {phase === "review" && (
          <div style={{ marginTop: 12 }}>
            <h3>Round Review</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {/* group answers by target (question owner) */}
              {(game?.questions || []).map((q, idx) => (
                <div key={idx} className="question-item">
                  <div style={{ fontWeight: 700 }}>{q.text}</div>
                  <div
                    style={{
                      marginTop: 8,
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    {(game?.answers || [])
                      .filter((a) => a.targetId === q.playerId)
                      .map((a, i) => (
                        <div
                          key={i}
                          style={{
                            background: "#fff6fb",
                            padding: 8,
                            borderRadius: 8,
                          }}
                        >
                          <div style={{ fontWeight: 600 }}>
                            {game.players.find((p) => p.id === a.playerId)
                              ?.name || "Unknown"}
                          </div>
                          <div style={{ marginTop: 6 }}>{a.text}</div>
                        </div>
                      ))}
                  </div>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 12 }}>
              <button className="btn" onClick={next}>
                Next Round
              </button>
            </div>
          </div>
        )}
      </div>

      {/* hearts overlay for visual */}
      <div
        style={{
          position: "fixed",
          right: 12,
          top: 80,
          opacity: 0.9,
          pointerEvents: "none",
        }}
        aria-hidden
      >
        <svg
          width="120"
          height="120"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M12 21s-6.716-4.35-9.25-6.912C-1.013 8.605 4.5 4 7.5 6.5 9 8 12 11 12 11s3-3 4.5-4.5C19.5 4 25.014 8.605 21.25 14.088 18.716 16.65 12 21 12 21z"
            fill="#ff7fa6"
            opacity="0.15"
          />
        </svg>
      </div>
    </div>
  );
}
