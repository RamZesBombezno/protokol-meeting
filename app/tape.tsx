import { useId } from "react";

// Original illustration. The two spools also act as the busy indicator.
function Spool({ x }: { x: number }) {
  return (
    <g transform={`translate(${x},51)`}>
      <circle r="16" fill="#171c22" stroke="#11151b" />
      <g className="reel">
        <circle r="12" fill="#faf7ed" stroke="#0f1215" strokeWidth="1.5" />
        <circle r="8.5" fill="#292c2f" />
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <path key={a} transform={`rotate(${a})`} fill="#faf7ed" d="M-1.6 6h3.2v4h-3.2z" />
        ))}
        <circle r="4.3" fill="#f3f3ef" />
      </g>
    </g>
  );
}
export function Tape({ color = "#ff6638", mini = false }: { color?: string; mini?: boolean }) {
  const prefix = useId().replace(/:/g, "");
  const ref = (s: string) => `url(#${prefix}${s})`;
  return (
    <svg
      className={mini ? "mini" : "hero-art"}
      viewBox={mini ? "0 0 174 114" : "0 0 420 184"}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <pattern id={prefix + "ridged"} width="3" height="3" patternUnits="userSpaceOnUse">
          <path d="M0 0H3" stroke="#f9fafb" opacity=".23" strokeWidth=".8" />
        </pattern>
        <linearGradient id={prefix + "case"} x2=".28" y2="1">
          <stop stopColor="#51555a" />
          <stop offset="1" stopColor="#24272a" />
        </linearGradient>
        <linearGradient id={prefix + "wrap"} x2=".9" y2=".75">
          <stop stopColor="white" stopOpacity=".16" />
          <stop offset=".58" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".08" />
        </linearGradient>
        <clipPath id={prefix + "shell"}>
          <rect x="10" y="9" width="151" height="72" rx="5" />
        </clipPath>
      </defs>
      {!mini && (
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M5 123c30 2 50-42 78-15 33 32-27 56-23 23 5-33 66 16 109-7M230 135c64 54 95 5 106-42 16-65 66-31 34-10-22 14-50 13-38 40 14 29 53-11 84-12"
            stroke="#171a1d"
            strokeWidth="3.3"
          />
          <path
            d="M16 122c36-9 37-41 64-16 M68 146c21 4 35-30 14-40 M339 83c17-52 60-29 36-4"
            stroke="#fff"
            opacity=".55"
            strokeWidth="1"
          />
        </g>
      )}
      <g transform={mini ? "translate(2 2)" : "translate(116 28) rotate(-9 96 62) scale(1.13)"}>
        <rect
          x="1"
          y="4"
          width="170"
          height="107"
          rx="8"
          fill="#171819"
          stroke="#111"
          strokeWidth="1.4"
        />
        <rect
          x="0"
          y="0"
          width="170"
          height="106"
          rx="7"
          stroke="#151719"
          strokeWidth="1.6"
          fill={ref("case")}
        />
        <rect
          x="2"
          y="2"
          width="166"
          height="102"
          rx="5"
          stroke="#919393"
          strokeWidth=".6"
          fill={ref("ridged")}
        />
        <rect x="8" y="7" width="155" height="76" rx="7" fill="#17191b" />
        <g clipPath={ref("shell")}>
          <rect x="10" y="9" width="151" height="72" fill="#fdf9e9" />
          <path d="M10 31h151v51H10z" fill={color} />
          <path d="M10 65h151v2H10zm0 5h151v2H10z" fill="#242424" />
          <path d="M10 75h151v6H10z" fill="#242424" />
          <rect x="15" y="13.2" width="14" height="14" rx="2" fill="#202327" />
          <path d="m19 24 3-8 3 8m-5-2h4" fill="none" stroke="#fffcf4" strokeWidth="1.5" />
          <path d="M34 19h117M34 25h117" stroke="#848177" strokeWidth=".75" />
          <path d="M14 9h146v73H14z" fill={ref("wrap")} />
        </g>
        <rect
          x="32"
          y="32"
          width="106"
          height="38"
          rx="19"
          fill="#171819"
          stroke="#faf5dd"
          strokeWidth="1.5"
        />
        <rect
          x="65"
          y="40"
          width="40"
          height="22"
          rx="3"
          fill="#595959"
          stroke="#0a0b0c"
          strokeWidth="1.6"
        />
        <path d="M81 41h17v20H81c2-7 2-14 0-20" fill="#e1decf" />
        <path
          d="M69 56h32m-31-3v-4m6 4v-3m6 3v-5m6 5v-3m6 3v-4m6 4v-3"
          stroke="white"
          strokeWidth=".8"
        />
        <Spool x={51} />
        <Spool x={119} />
        <path
          d="m31 106 5.2-17.8Q37 86 41 86h89q3 0 4 3l5 17"
          fill="#35383b"
          stroke="#141619"
          strokeWidth="1.5"
        />
        <path d="M37 89h96" stroke="#73787a" strokeWidth="1" />
        {[48, 65, 105, 122].map((x, i) => (
          <circle
            key={x}
            cx={x}
            cy={i === 1 || i === 2 ? 96 : 99}
            r={i === 1 || i === 2 ? 2.9 : 4.2}
            stroke="#060607"
            strokeWidth="1.3"
            fill={i === 1 || i === 2 ? "#101213" : "#ebede9"}
          />
        ))}
        {[
          [5, 5],
          [165, 5],
          [5, 101],
          [165, 101],
          [85, 94],
        ].map(([x, y]) => (
          <g key={x + "-" + y} transform={`translate(${x} ${y}) rotate(36)`}>
            <circle r="2.35" fill="#bcbcb9" stroke="#131416" />
            <path d="M-1.5 0h3m-1.5-1.5v3" stroke="#303235" strokeWidth=".8" />
          </g>
        ))}
      </g>
    </svg>
  );
}
