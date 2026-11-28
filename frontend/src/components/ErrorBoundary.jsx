import React from "react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          padding: "40px 20px",
          maxWidth: "600px",
          margin: "40px auto",
          background: "rgba(30, 45, 38, 0.9)",
          border: "1px solid rgba(156, 230, 187, 0.3)",
          borderRadius: "16px",
          textAlign: "center",
          color: "#edf5ef",
          fontFamily: "Inter, sans-serif"
        }}>
          <h2 style={{ color: "#9ce6bb", marginBottom: "12px" }}>Something went wrong</h2>
          <p style={{ color: "#9eafa5", fontSize: "0.95rem", marginBottom: "20px" }}>
            {this.state.error?.message || "An unexpected error occurred in this view."}
          </p>
          <button
            onClick={() => {
              this.setState({ hasError: false, error: null });
              window.location.reload();
            }}
            style={{
              padding: "10px 22px",
              background: "linear-gradient(120deg, #b5f0c9, #83d9c9)",
              color: "#10251b",
              border: "none",
              borderRadius: "10px",
              fontWeight: 700,
              cursor: "pointer"
            }}
          >
            Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
