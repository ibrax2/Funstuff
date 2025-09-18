# The Game — Gift App

Simple Next.js quiz game for two players. Pink theme, hearts, and an in-memory backend so you can share a link.

Run locally (Windows PowerShell):

```powershell
cd "c:\Users\hjkla\Funstuff"
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

Notes:

- This uses an in-memory store (API routes). If the server restarts, games are lost.
- For multi-device syncing we use short polling every 1.5s.
