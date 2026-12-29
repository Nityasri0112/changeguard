import { Link } from "react-router-dom";
import { Zap, GitCompare, Users, ShieldCheck } from "lucide-react";
import Layout from "../components/Layout";
import ImpactNetwork from "../components/ImpactNetwork";

const FEATURES = [
  { icon: GitCompare,  label: "OpenAPI Diff",      color: "var(--color-cyan)" },
  { icon: Users,       label: "Consumer Scanning", color: "var(--color-violet-light)" },
  { icon: Zap,         label: "Impact Analysis",   color: "var(--color-blue-light)" },
  { icon: ShieldCheck, label: "Risk Assessment",   color: "var(--color-success)" },
];

export default function HomePage() {
  return (
    <Layout>
      <div
        style={{
          position: "relative",
          minHeight: "calc(100vh - 60px)",
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "4rem 2rem 5rem",
        }}
      >
        {/* Perspective grid */}
        <div className="hero-grid" />

        {/* Ambient orbs */}
        <div className="orb orb-blue animate-drift"
          style={{ width: "500px", height: "500px", top: "-100px", left: "-150px", animationDuration: "22s" }} />
        <div className="orb orb-cyan animate-drift"
          style={{ width: "400px", height: "400px", bottom: "-80px", right: "-100px", animationDuration: "18s", animationDelay: "4s" }} />
        <div className="orb orb-violet animate-drift"
          style={{ width: "350px", height: "350px", top: "40%", left: "60%", animationDuration: "26s", animationDelay: "8s" }} />

        {/* Two-column hero */}
        <div
          style={{
            position: "relative",
            zIndex: 10,
            width: "100%",
            maxWidth: "1100px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "3rem",
            flexWrap: "wrap",
          }}
        >
          {/* ── Left: hero text ── */}
          <div style={{ flex: "1 1 420px", minWidth: 0 }}>
            <div style={{ marginBottom: "1.5rem" }}>
              <span className="badge badge-cyan" style={{ fontSize: "0.7rem", letterSpacing: "0.08em" }}>
                API Change Intelligence
              </span>
            </div>

            <h1
              style={{
                fontSize: "clamp(2.4rem, 5vw, 3.8rem)",
                fontWeight: 800,
                lineHeight: 1.1,
                letterSpacing: "-0.03em",
                margin: "0 0 1.5rem",
              }}
            >
              <span style={{ color: "var(--color-text-primary)" }}>Know the impact</span>
              <br />
              <span className="shimmer-text">before you ship.</span>
            </h1>

            <p
              style={{
                fontSize: "clamp(0.95rem, 1.8vw, 1.1rem)",
                color: "var(--color-text-secondary)",
                lineHeight: 1.75,
                margin: "0 0 2.5rem",
                maxWidth: "480px",
              }}
            >
              ChangeGuard detects breaking API changes, scans your Python consumers
              with AST analysis, and maps every affected call site — before a single
              deployment.
            </p>

            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", marginBottom: "3rem" }}>
              <Link to="/analysis" style={{ textDecoration: "none" }}>
                <button className="btn-primary" style={{ padding: "12px 28px", fontSize: "0.95rem" }}>
                  <Zap size={16} />
                  Run Analysis
                </button>
              </Link>
              <a
                href="https://github.com/Nityasri0112/changeguard"
                target="_blank"
                rel="noopener noreferrer"
                style={{ textDecoration: "none" }}
              >
                <button className="btn-ghost" style={{ padding: "12px 24px", fontSize: "0.95rem" }}>
                  View on GitHub
                </button>
              </a>
            </div>

            {/* Feature pills */}
            <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
              {FEATURES.map(({ icon: Icon, label, color }) => (
                <div
                  key={label}
                  className="glass"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    padding: "6px 14px",
                    borderRadius: "999px",
                    fontSize: "0.8rem",
                    color: "var(--color-text-secondary)",
                  }}
                >
                  <Icon size={13} style={{ color }} />
                  {label}
                </div>
              ))}
            </div>
          </div>

          {/* ── Right: Impact Network ── */}
          <div
            style={{
              flex: "0 0 auto",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "min(400px, 90vw)",
            }}
          >
            <ImpactNetwork />
          </div>
        </div>
      </div>
    </Layout>
  );
}
