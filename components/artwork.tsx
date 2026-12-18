// Small, self-contained illustrations. No remote assets or tracking.
export function Plane() {
  return (
    <svg className="plane" width="315" height="106" viewBox="0 0 315 106" fill="none" aria-hidden="true">
      <path
        d="M4 78c46-39 97 4 136-9 42-14 3-44-13-28-21 22 21 75 110 7"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeDasharray="5 7"
      />
      <g transform="translate(238 7) rotate(5 35 33)" strokeLinejoin="round">
        <path d="M1 30 68 3 29 44Z" fill="#ff8750" />
        <path d="M22 37 68 3 31 48 20 64Z" fill="#bd3814" />
        <path d="M27 42 20 64 42 48 68 3Z" fill="#ffb38b" />
        <path d="M27 42 68 3 55 60Z" fill="#ff5621" />
        <path d="m1 30 21 7 46-34Z" fill="#ff7940" />
        <path d="m22 37 46-34-41 39" stroke="#ff965f" strokeWidth="1" />
      </g>
    </svg>
  );
}

export function Paper() {
  return (
    <svg aria-hidden="true" className="paper" width="234" height="176" viewBox="0 0 234 176" fill="none">
      <defs>
        <linearGradient id="sheet" x1="0" x2=".5" y1="0" y2="1">
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#f4f5f8" />
        </linearGradient>
        <linearGradient id="folder" x1="0" y1=".5" x2="1" y2=".5">
          <stop stopColor="#ff9c6a" />
          <stop offset="1" stopColor="#ff602b" />
        </linearGradient>
        <filter id="shade" x="-60%" width="220%" y="-50%" height="210%">
          <feDropShadow dx="0" dy="6" stdDeviation="5" floodColor="#313849" floodOpacity=".12" />
        </filter>
      </defs>
      <g filter="url(#shade)">
        <g transform="rotate(-13 110 86)">
          <rect x="61" y="24" width="96" height="122" rx="11" fill="url(#folder)" />
          <path d="M72 31h58" stroke="#ffb895" strokeWidth="2" strokeLinecap="round" />
        </g>
        <g transform="rotate(8 120 86)">
          <path
            d="M80 17h65l24 24v96a10 10 0 0 1-10 10H80a10 10 0 0 1-10-10V27a10 10 0 0 1 10-10Z"
            fill="url(#sheet)"
            stroke="#d7dbe3"
            strokeWidth="1.3"
          />
          <path d="M145 17v16a8 8 0 0 0 8 8h16" fill="#e1e4eb" stroke="#d6dae2" />
          <path d="M87 42h32" stroke="#465061" strokeWidth="6" strokeLinecap="round" />
          <path d="M87 56h54M87 65h40" stroke="#cdd4df" strokeWidth="4" strokeLinecap="round" />
          {[0, 1, 2].map((i) => (
            <g key={i} transform={`translate(86 ${79 + i * 19})`}>
              <rect
                x="0"
                y="0"
                width="10"
                height="10"
                rx="2.5"
                stroke={i === 2 ? "#bdc5d3" : "#ff6937"}
                strokeWidth="1.6"
              />
              {i !== 2 && (
                <path
                  d="m2 4 3 3 7-8"
                  stroke="#f95a21"
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}
              <path
                d={i === 2 ? "M19 5h20" : "M19 5h31"}
                stroke="#c8ced9"
                strokeWidth="4"
                strokeLinecap="round"
              />
            </g>
          ))}
        </g>
        <g transform="translate(179 58) rotate(32)">
          <path d="M0 5q0-5 5-5h7q5 0 5 5v76L8.5 98 0 81Z" fill="#ffc59d" />
          <path d="M0 5q0-5 5-5h7q5 0 5 5v6H0Z" fill="#343a48" />
          <path fill="#afb6c4" d="M0 10h17v6H0Z" />
          <path fill="#fe6028" d="M0 16h17v65l-4-2-5 2-4-2-4 2Z" />
          <path fill="#ff9a61" d="M0 16h5v63l-5 2Z" />
          <path fill="#df461b" d="M12 16h5v65l-5-2Z" />
          <path d="m5 91 3.5 7 3.5-7Z" fill="#323644" />
        </g>
      </g>
      <path d="m36 63 2.4 8.6L47 74l-8.6 2.4L36 85l-2.4-8.6L25 74l8.6-2.4Z" fill="#ff652c" />
      <path d="m193 23 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="#ff9867" />
      <g strokeLinecap="round" strokeWidth="2.6">
        <path d="m44 113-7 6m14 2-3 8M179 133l6 7m0-14 10 3" stroke="#ff7842" />
        <path d="M43 32l-5-6m13 2-2-9" stroke="currentColor" />
      </g>
    </svg>
  );
}
