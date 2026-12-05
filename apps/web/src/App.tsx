import { useState } from "react";

type HealthResponse = {
  status: string;
  service: string;
  timestamp: string;
};

function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function checkConnection() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/health");

      if (!response.ok) {
        throw new Error("Backend health check failed.");
      }

      const data: HealthResponse = await response.json();
      setHealth(data);
    } catch {
      setHealth(null);
      setError("Unable to connect to the FieldSync API.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="container">
      <header className="header">
        <a className="brand" href="/">FieldSync<span>.</span></a>
        <span className="status-label">DEVELOPMENT PREVIEW</span>
      </header>

      <section className="hero">
        <p className="eyebrow">FIELD OPERATIONS PLATFORM</p>

        <h1>
          Collect anywhere.
          <br />
          <span>Synchronise everywhere.</span>
        </h1>

        <p className="description">
          Reliable field data collection, even when the internet
          isn't available.
        </p>

        <button onClick={checkConnection} disabled={loading}>
          {loading ? "Checking..." : "Check API connection"}
        </button>

        {health && (
          <div className="result success">
            API status: {health.status}
            <br />
            Service: {health.service}
          </div>
        )}

        {error && <div className="result error">{error}</div>}
      </section>

      <footer>
        FieldSync © 2026 · Built for reliable field operations.
      </footer>
    </main>
  );
}

export default App;
