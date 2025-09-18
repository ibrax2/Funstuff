import { nanoid } from "nanoid";

// Simple in-memory store: { id: { id, players: [{id,name}], questions: [], status: 'open'|'running'|'ended', turn:0 } }
const games = new Map();

export function createGame(hostName) {
  const id = nanoid(8);
  const game = {
    id,
    players: [{ id: nanoid(6), name: hostName || "Host" }],
    // turns: array of { questions: [{playerId,text}], answers: [{playerId,text}], submissions: {questions:Set,answers:Set} }
    turns: [],
    status: "open", // open | collecting | answering | review | ended
    turn: 0,
  };
  games.set(id, game);
  return game;
}

export function getGame(id) {
  return games.get(id);
}

export function joinGame(id, name) {
  const g = games.get(id);
  if (!g) return null;
  const n = typeof name === "string" ? name.trim() : "";
  const player = { id: nanoid(6), name: n ? n : "Player" };
  g.players.push(player);
  return player;
}

function ensureTurn(g) {
  const idx = g.turn;
  if (!g.turns[idx]) {
    g.turns[idx] = {
      questions: [],
      answers: [],
      submissions: { questions: new Set(), answers: new Set() },
    };
  }
  return g.turns[idx];
}

export function submitQuestion(id, playerId, text) {
  const g = games.get(id);
  if (!g) return null;
  if (g.status === "ended") return null;
  // set collecting status
  if (g.status === "open") g.status = "collecting";
  const t = ensureTurn(g);
  // prevent multiple questions from same player for the same turn
  if (t.submissions.questions.has(playerId)) return false;
  t.questions.push({ playerId, text, createdAt: Date.now() });
  t.submissions.questions.add(playerId);
  // if all players submitted questions, move to answering
  if (t.submissions.questions.size >= g.players.length) {
    g.status = "answering";
  }
  return true;
}

export function forceAnswering(id) {
  const g = games.get(id);
  if (!g) return null; // game not found
  if (g.status === "ended") return false; // game ended
  // ensure turn exists
  ensureTurn(g);
  g.status = "answering";
  return true;
}

export function submitAnswer(id, playerId, targetId, text) {
  const g = games.get(id);
  if (!g) return null;
  if (g.status === "ended") return null;
  const t = ensureTurn(g);
  // answers are targeted at a question owner (targetId)
  const key = `${playerId}:${targetId}`;
  // prevent duplicate answer for same player-target
  if (t.submissions.answers.has(key)) return false;
  t.answers.push({ playerId, targetId, text, createdAt: Date.now() });
  // track per answerer:target pair so each player can answer each question
  t.submissions.answers.add(key);
  // expected submissions: each player answers each question (n * m)
  const expected = g.players.length * (t.questions ? t.questions.length : 0);
  if (t.submissions.answers.size >= expected && expected > 0) {
    g.status = "review";
  }
  return true;
}

export function nextTurn(id) {
  const g = games.get(id);
  if (!g) return null;
  // move to next turn: increment turn and reset status to collecting
  g.turn += 1;
  g.status = "open";
  return g.turn;
}

export function endGame(id) {
  const g = games.get(id);
  if (!g) return null;
  g.status = "ended";
  return true;
}
