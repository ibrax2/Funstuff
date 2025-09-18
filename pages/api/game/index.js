import { createGame } from "./store";

export default function handler(req, res) {
  if (req.method === "POST") {
    const { hostName } = req.body || {};
    const g = createGame(hostName);
    // return the game id and the initial host player so clients can persist it
    const hostPlayer = g.players && g.players[0] ? g.players[0] : null;
    res.status(201).json({ id: g.id, player: hostPlayer });
  } else {
    res.status(200).json({ ok: true });
  }
}
