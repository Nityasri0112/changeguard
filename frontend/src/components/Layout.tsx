import { Link, useLocation } from "react-router-dom";
import { Shield, Zap } from "lucide-react";
import type { ReactNode } from "react";

export default function Layout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();

  return (
    <>
      <nav className="nav">
        <Link
          to="/"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            textDecoration: "none",
            flex: 1,
          }}
        >
          <Shield
            size={20}
            style={{ color: "var(--color-cyan)", flexShrink: 0 }}
          />
          <span
            style={{
              fontWeight: 700,
              fontSize: "1rem",
              letterSpacing: "-0.01em",
              color: "var(--color-text-primary)",
            }}
          >
            Change<span style={{ color: "var(--color-cyan)" }}>Guard</span>
          </span>
        </Link>

        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <Link
            to="/"
            style={{
              fontSize: "0.875rem",
              color:
                pathname === "/"
                  ? "var(--color-text-primary)"
                  : "var(--color-text-secondary)",
              textDecoration: "none",
              transition: "color 0.2s",
            }}
          >
            Home
          </Link>
          <Link to="/analysis" style={{ textDecoration: "none" }}>
            <button className="btn-primary" style={{ padding: "7px 16px", fontSize: "0.825rem" }}>
              <Zap size={14} />
              Run Analysis
            </button>
          </Link>
        </div>
      </nav>

      <main style={{ paddingTop: "60px" }}>{children}</main>
    </>
  );
}
