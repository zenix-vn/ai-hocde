/** Minh hoạ mạch ESP32 + màn 3.5" đang hiện đồng hồ và dẫn đường. Vẽ tay bằng SVG, màu thân mạch theo giao diện, màn hình luôn tối. */
export default function HeroArt() {
  return (
    <svg viewBox="0 0 560 440" role="img" aria-label="Mạch ESP32 gắn màn hình cảm ứng đang hiện đồng hồ và mũi tên dẫn đường">
      <defs>
        <linearGradient id="ha-edge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="var(--brand-a)" stopOpacity=".7" /><stop offset="1" stopColor="var(--brand-b)" stopOpacity=".7" /></linearGradient>
        <linearGradient id="ha-screen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0c1424" /><stop offset="1" stopColor="#070b14" /></linearGradient>
      </defs>
      {/* thân mạch */}
      <rect x="60" y="40" width="440" height="330" rx="28" fill="var(--surface-2)" stroke="url(#ha-edge)" strokeWidth="1.5" />
      <g stroke="var(--border-2)" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity=".9">
        <path d="M60 110h22l14 14h18M60 250h26l12-12h24M500 90h-24l-14 14h-20M500 290h-22l-14-14h-26" />
        <path d="M120 370v-18M150 370v-14M410 370v-18M380 370v-14" />
      </g>
      {[110, 150, 190, 230, 270, 310].map((y) => <circle key={`l${y}`} cx="74" cy={y} r="3" fill="var(--border-2)" />)}
      {[110, 150, 190, 230, 270, 310].map((y) => <circle key={`r${y}`} cx="486" cy={y} r="3" fill="var(--border-2)" />)}
      {/* màn hình */}
      <rect x="100" y="70" width="360" height="250" rx="14" fill="url(#ha-screen)" stroke="var(--border-2)" />
      <g fontFamily="var(--font)" fill="#e9edf8">
        <text x="124" y="108" fontSize="12" fill="#8591b0">21:45</text>
        <circle cx="428" cy="103" r="4" fill="#22d3ee" /><path d="M408 100a8 8 0 0111 0M411 104a4 4 0 015 0" stroke="#8591b0" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        <text x="124" y="190" fontSize="62" fontWeight="700" letterSpacing="-2">21:45</text>
        <text x="126" y="216" fontSize="14" fill="#aeb8d4">Thứ Bảy, 12 tháng 12</text>
        <text x="126" y="236" fontSize="12" fill="#8591b0">Âm lịch 2 tháng 11</text>
        {/* thẻ dẫn đường */}
        <rect x="124" y="252" width="192" height="52" rx="12" fill="#121b30" stroke="#223052" />
        <path d="M146 288v-14l-10 10 M146 274l10 10" stroke="#22d3ee" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <text x="172" y="276" fontSize="17" fontWeight="700">150 m</text>
        <text x="172" y="293" fontSize="11" fill="#8591b0">Rẽ phải · Nguyễn Trãi</text>
        {/* thời tiết */}
        <rect x="330" y="140" width="110" height="68" rx="12" fill="#121b30" stroke="#223052" />
        <path d="M356 186a8 8 0 01-1-15.9 11 11 0 0121 2.3 7.4 7.4 0 01-1.2 13.6z" stroke="#22d3ee" strokeWidth="2" fill="none" strokeLinejoin="round" />
        <text x="388" y="170" fontSize="20" fontWeight="700">22°</text>
        <text x="388" y="188" fontSize="11" fill="#8591b0">Hà Nội</text>
        <rect x="330" y="220" width="110" height="84" rx="12" fill="#121b30" stroke="#223052" />
        <text x="344" y="244" fontSize="11" fill="#8591b0">Giới hạn</text>
        <circle cx="385" cy="274" r="19" fill="#fff" /><circle cx="385" cy="274" r="14.5" fill="none" stroke="#e5484d" strokeWidth="4" />
        <text x="385" y="279.5" fontSize="15" fontWeight="800" fill="#0a0e17" textAnchor="middle">50</text>
      </g>
      {/* cổng USB */}
      <rect x="240" y="364" width="80" height="26" rx="8" fill="var(--surface-3)" stroke="var(--border-2)" />
      <rect x="252" y="372" width="56" height="10" rx="4" fill="var(--bg)" />
      {/* chip */}
      <rect x="440" y="332" width="40" height="28" rx="6" fill="var(--bg-2)" stroke="var(--border-2)" />
      <path d="M452 340v12M460 340v12M468 340v12" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" opacity=".8" />
    </svg>
  )
}
