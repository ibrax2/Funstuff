import "../styles/globals.css";
import Head from "next/head";
import { useEffect, useState } from "react";

function Hearts() {
  const [hearts, setHearts] = useState([]);
  useEffect(() => {
    // generate hearts on the client only (avoid SSR hydration mismatch)
    const arr = Array.from({ length: 14 }).map((_, i) => ({
      id: i,
      left: Math.round(Math.random() * 94) + "%",
      bottom: Math.round(Math.random() * 28) + "px",
      size: 14 + Math.round(Math.random() * 28),
      delay: (Math.random() * 2).toFixed(2) + "s",
    }));
    setHearts(arr);
  }, []);
  if (!hearts.length) return <div className="hearts-bg" aria-hidden></div>;
  return (
    <>
      <div className="hearts-bg" aria-hidden></div>
      <div aria-hidden className="global-hearts">
        {hearts.map((h) => (
          <div
            key={h.id}
            className="bottom-heart"
            style={{
              left: h.left,
              bottom: h.bottom,
              width: h.size,
              height: h.size,
              animationDelay: h.delay,
            }}
          />
        ))}
      </div>
    </>
  );
}

export default function App({ Component, pageProps }) {
  return (
    <>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>The Game</title>
      </Head>
      <Hearts />
      <Component {...pageProps} />
    </>
  );
}
