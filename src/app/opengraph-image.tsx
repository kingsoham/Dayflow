import { ImageResponse } from "next/og";

export const alt = "DAYFLOW — Plan. Organize. Achieve.";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0e0e0f",
          padding: "64px 72px",
          fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
          color: "#ededef",
          border: "1px solid #26262a",
        }}
      >
        {/* Top Row: Brand Mark + URL Pill */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            <div
              style={{
                width: "60px",
                height: "60px",
                borderRadius: "16px",
                backgroundColor: "#18181b",
                border: "1px solid #2f2f35",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg
                width="36"
                height="36"
                viewBox="0 0 32 32"
                fill="none"
              >
                <path
                  d="M6.5 10H19.5"
                  stroke="#FAFAFA"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <path
                  d="M6.5 16H25.5"
                  stroke="#FAFAFA"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <path
                  d="M6.5 22H14.5"
                  stroke="#FAFAFA"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <circle cx="22.8" cy="22" r="2.6" fill="#2DD4BF" />
              </svg>
            </div>
            <span
              style={{
                fontSize: "28px",
                fontWeight: 700,
                letterSpacing: "0.04em",
                color: "#ededef",
              }}
            >
              DAYFLOW
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "10px 18px",
              borderRadius: "999px",
              border: "1px solid #2a2a2f",
              backgroundColor: "#161618",
              fontSize: "18px",
              color: "#a1a1aa",
            }}
          >
            dayflow.cc.cd
          </div>
        </div>

        {/* Middle Hero Copy */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "20px",
            maxWidth: "920px",
          }}
        >
          <div
            style={{
              fontSize: "76px",
              fontWeight: 700,
              lineHeight: 1.05,
              letterSpacing: "-0.03em",
              color: "#ededef",
            }}
          >
            Plan. Organize. Achieve.
          </div>
          <div
            style={{
              fontSize: "28px",
              lineHeight: 1.4,
              color: "#9a9aa2",
              fontWeight: 400,
            }}
          >
            Tasks, projects, studies, notes, calendar, goals, and habits — all in
            one calm personal workspace.
          </div>
        </div>

        {/* Bottom Subtle UI Accent Strip */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            borderTop: "1px solid #26262a",
            paddingTop: "28px",
          }}
        >
          <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
            {["Tasks", "Projects", "Studies", "Notes", "Calendar", "Habits"].map(
              (label) => (
                <div
                  key={label}
                  style={{
                    display: "flex",
                    padding: "8px 16px",
                    borderRadius: "8px",
                    backgroundColor: "#161618",
                    border: "1px solid #26262a",
                    fontSize: "16px",
                    color: "#d4d4d8",
                  }}
                >
                  {label}
                </div>
              )
            )}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              fontSize: "16px",
              color: "#71717a",
            }}
          >
            <div
              style={{
                width: "8px",
                height: "8px",
                borderRadius: "999px",
                backgroundColor: "#2dd4bf",
              }}
            />
            by OMG India
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
