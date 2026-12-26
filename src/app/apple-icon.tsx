import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#18181b",
          borderRadius: "40px",
        }}
      >
        <svg width="112" height="112" viewBox="0 0 32 32" fill="none">
          <path
            d="M6.5 10H19.5"
            stroke="#FAFAFA"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M6.5 16H25.5"
            stroke="#FAFAFA"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M6.5 22H14.5"
            stroke="#FAFAFA"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle cx="22.8" cy="22" r="2.6" fill="#2DD4BF" />
        </svg>
      </div>
    ),
    {
      ...size,
    }
  );
}
