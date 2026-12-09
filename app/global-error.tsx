"use client";

/** Last-resort boundary if the root layout itself fails. Keeps styling self-contained. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#f5eedf", color: "#24140f", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0 }}>
        <div style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ color: "#7b1e2b" }}>SQL Empire hit a problem</h1>
          <p>Your progress is stored in your browser and is safe.</p>
          <button onClick={reset} style={{ marginTop: 12, padding: "8px 16px", background: "#7b1e2b", color: "#fff7e6", border: 0, borderRadius: 8, cursor: "pointer" }}>
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
