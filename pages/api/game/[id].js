import {
  getGame,
  joinGame,
  submitQuestion,
  submitAnswer,
  nextTurn,
  endGame,
  forceAnswering,
} from "./store";

export default function handler(req, res) {
  const { id } = req.query;
  if (req.method === "GET") {
    const g = getGame(id);
    if (!g) return res.status(404).json({ error: "not found" });
    // include a shallow view of current turn
    const currentTurn = g.turns[g.turn] || {
      questions: [],
      answers: [],
      submissions: { questions: new Set(), answers: new Set() },
    };
    // convert sets to arrays for JSON
    const view = {
      id: g.id,
      players: g.players,
      status: g.status,
      turn: g.turn,
      questions: currentTurn.questions,
      answers: currentTurn.answers,
      submissions: {
        questions: Array.from(currentTurn.submissions.questions || []),
        answers: Array.from(currentTurn.submissions.answers || []),
      },
    };
    return res.status(200).json(view);
  }

  if (req.method === "POST") {
    const { action } = req.query;
    const body = req.body || {};
    if (action === "join") {
      const p = joinGame(id, body.name);
      if (!p) return res.status(404).json({ error: "not found" });
      return res.status(200).json(p);
    }
    if (action === "submit") {
      const ok = submitQuestion(id, body.playerId, body.text);
      if (ok === null) return res.status(404).json({ error: "not found" });
      if (ok === false)
        return res.status(409).json({ error: "already submitted" });
      return res.status(200).json({ ok: true });
    }
    if (action === "submit-answer") {
      const ok = submitAnswer(id, body.playerId, body.targetId, body.text);
      if (!ok)
        return res.status(400).json({ error: "unable to submit answer" });
      return res.status(200).json({ ok: true });
    }
    if (action === "next") {
      const t = nextTurn(id);
      if (t === null) return res.status(404).json({ error: "not found" });
      return res.status(200).json({ turn: t });
    }
    if (action === "start") {
      // force move to answering stage (useful if not all players submit)
      const ok = forceAnswering(id);
      if (ok === null) return res.status(404).json({ error: "not found" });
      if (ok === false)
        return res
          .status(400)
          .json({ error: "game already ended or cannot be started" });
      return res.status(200).json({ ok: true });
    }
    if (action === "end") {
      const ok = endGame(id);
      if (!ok) return res.status(404).json({ error: "not found" });
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: "unknown action" });
  }

  res.status(405).end();
}
