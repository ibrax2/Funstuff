import { useEffect } from "react";
import { useRouter } from "next/router";

export default function NotFound() {
  const router = useRouter();
  useEffect(() => {
    // immediately navigate back to home after a tiny delay so the user sees something
    const t = setTimeout(() => router.replace("/"), 600);
    return () => clearTimeout(t);
  }, []);
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        height: "100vh",
      }}
    >
      <div style={{ textAlign: "center" }}>
        <h2>Page not found</h2>
        <p>Returning to the home page...</p>
      </div>
    </div>
  );
}
