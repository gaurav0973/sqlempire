"use client";

/** Last-resort boundary if the root layout itself fails. Keeps styling self-contained. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          background: "#0a0a0a",
          color: "#fafafa",
          display: "grid",
          placeItems: "center",
          minHeight: "100vh",
          margin: 0,
        }}
      >
        <div style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontWeight: 500 }}>SQL Empire hit a problem</h1>
          <p>Your progress is saved to your account and in this browser, so it is safe.</p>
          <button
            onClick={reset}
            style={{
              marginTop: 12,
              padding: "8px 16px",
              background: "#fafafa",
              color: "#0a0a0a",
              border: 0,
              borderRadius: "0 10px 0 10px",
              cursor: "pointer",
            }}
          >
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
