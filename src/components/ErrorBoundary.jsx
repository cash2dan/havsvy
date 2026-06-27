import { Component } from "react";

// Hindrar att ett fel i ett delträd (t.ex. Leaflet) slår ut hela appen.
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("HavsVy ErrorBoundary:", error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            height: "100%",
            gap: 12,
            padding: 24,
            textAlign: "center",
            fontFamily: "JetBrains Mono, monospace",
          }}
        >
          <div style={{ fontSize: 28 }}>⚠️</div>
          <div style={{ color: "#00d4ff", fontSize: 13 }}>{this.props.label || "Något gick fel här"}</div>
          <div style={{ color: "#4a7a9b", fontSize: 10, maxWidth: 280 }}>{String(this.state.error?.message || this.state.error)}</div>
          <button
            onClick={() => this.setState({ error: null })}
            style={{
              background: "#0d1f35",
              border: "1px solid #00d4ff",
              borderRadius: 8,
              color: "#00d4ff",
              padding: "6px 12px",
              fontFamily: "JetBrains Mono",
              fontSize: 11,
              cursor: "pointer",
            }}
          >
            Försök igen
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
