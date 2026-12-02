// Pip's drawing: everything inside <svg class="mascot" viewBox="110 40 240 302">.
// Hosts wrap it in that svg element themselves (the site adds data-dock, ARIA, sizing).
// Class names are the contract with pip.css and the scripts (.tilt, .eye/.pupil,
// .antenna, .arm-r, props .it-*, accessories .acc-*): rename nothing here alone.
// Colors are fixed (not theme tokens) so he looks the same in light and dark mode.
// Static copies: public/mascot.svg (full) and public/favicon.svg (badge).
export const PIP_VIEWBOX = '110 40 240 302';

export const PIP_SVG = `
<ellipse class="shadow" cx="230" cy="328" rx="92" ry="11" fill="#000" fill-opacity="0.14" />
<g class="hop">
  <!-- Foot thrusters: hidden on the ground, lit while flying or hovering in the corner. -->
  <g class="thrusters">
    <path d="M190 330 Q201 362 212 330 Z" fill="#ffcf5c" />
    <path d="M248 330 Q259 362 270 330 Z" fill="#ffcf5c" />
    <path d="M195 330 Q201 348 207 330 Z" fill="#e2572b" />
    <path d="M253 330 Q259 348 265 330 Z" fill="#e2572b" />
  </g>
  <g class="float">
    <g class="tilt">
      <g class="arm arm-l">
        <rect x="128" y="196" width="34" height="66" rx="17" fill="#f1ebe2" stroke="#e2572b" stroke-width="9" transform="rotate(22 145 229)" />
      </g>
      <g class="arm arm-r">
        <rect x="298" y="196" width="34" height="66" rx="17" fill="#f1ebe2" stroke="#e2572b" stroke-width="9" transform="rotate(-22 315 229)" />
        <!-- Mug copy on the real arm: this is what he pulls from behind his back (.has-mug)
             before swapping to the front arm to drink. Same spot and size as the front one. -->
        <g class="mug-r" transform="translate(326 268) scale(1.8)">
          <path d="M3 -4 L3 -23 Q3 -27.4 -1.5 -27.4 L-25 -27.4" fill="none" stroke="#e2572b" stroke-width="3.9" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M3 -4 L3 -23 Q3 -27.4 -1.5 -27.4 L-25 -27.4" fill="none" stroke="#fffaf2" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M3 -4 L3 -23 Q3 -27.4 -1.5 -27.4 L-25 -27.4" fill="none" stroke="#3a2a1f" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" />
          <rect x="-10" y="-12" width="20" height="22" rx="4" fill="#fffaf2" stroke="#e2572b" stroke-width="2.6" />
          <path d="M10 -6 Q17 -6 17 1 Q17 8 10 8" fill="none" stroke="#e2572b" stroke-width="2.6" />
          <rect x="-7" y="-10" width="14" height="3" rx="1.2" fill="#3a2a1f" />
        </g>
        <!-- Props he pulls from behind his back (.hold-<name>), see mascot-jobs.ts. -->
        <g class="it it-book" data-s="1.6" transform="translate(326 268) scale(1.6)"><path d="M0 -8 Q-7 -11 -14 -8 L-14 8 Q-7 5 0 8 Q7 5 14 8 L14 -8 Q7 -11 0 -8 Z" fill="#fffaf2" stroke="#e2572b" stroke-width="2.4" stroke-linejoin="round" /><path d="M0 -8 V8" stroke="#e2572b" stroke-width="2" /><path class="page-lines" d="M-11 -4 H-3 M-11 0 H-3 M-11 4 H-5 M3 -4 H11 M3 0 H11 M3 4 H9" stroke="#c9c4ba" stroke-width="1.4" /></g>
        <g class="it it-cloth" data-s="1.5" transform="translate(326 268) scale(1.5)"><path d="M-10 -8 Q0 -13 10 -8 Q13 0 9 9 Q0 12 -9 9 Q-13 0 -10 -8 Z" fill="#ffcf5c" stroke="#c98a12" stroke-width="2" stroke-linejoin="round" /><path d="M-5 -5 Q-2 0 -6 6 M2 -6 Q5 0 1 7" fill="none" stroke="#c98a12" stroke-width="1.4" stroke-linecap="round" /></g>
        <g class="it it-can" data-s="1.5" transform="translate(326 268) scale(1.5)"><path d="M8 -1 L21 -10" stroke="#3a8fc7" stroke-width="3.2" stroke-linecap="round" /><rect x="-10" y="-8" width="19" height="16" rx="3" fill="#8fd0f5" stroke="#3a8fc7" stroke-width="2.4" /><path d="M-10 -4 Q-17 0 -10 5" fill="none" stroke="#3a8fc7" stroke-width="2.4" /></g>
        <g class="it it-pen" data-s="1.4" transform="translate(326 268) scale(1.4)"><rect x="-3" y="-12" width="6" height="20" rx="2" fill="#ffe066" stroke="#c98a12" stroke-width="1.8" /><path d="M-3 -12 L0 -17 L3 -12 Z" fill="#ffcf00" stroke="#c98a12" stroke-width="1.4" stroke-linejoin="round" /></g>
        <g class="it it-box" data-s="1.6" transform="translate(326 268) scale(1.6)"><rect x="-12" y="-10" width="24" height="20" rx="2" fill="#d9a066" stroke="#9c6b38" stroke-width="2" /><rect x="-3" y="-10" width="6" height="20" fill="#e2572b" opacity="0.85" /><path d="M-12 -4 H12" stroke="#9c6b38" stroke-width="1.2" /></g>
        <g class="it it-driver" transform="translate(323 262)"><rect x="-3.5" y="-4" width="7" height="13" rx="3" fill="#e2572b" /><rect x="-1.2" y="9" width="2.4" height="14" rx="1" fill="#9a958c" /></g>
        <!-- Long-handled brush for painting: reaches well above his head, so he can paint a
             line while his whole body stays below it. Drawn along the arm (down at rest). -->
        <g class="it it-longbrush" transform="translate(323 262)"><rect x="-2.6" y="-6" width="5.2" height="104" rx="2.4" fill="#c9a27a" stroke="#9c7a54" stroke-width="1.2" /><rect x="-3.4" y="96" width="6.8" height="6" rx="1" fill="#9a958c" /><path class="bristles" d="M-4.2 102 Q0 118 4.2 102 Z" fill="#e2572b" /></g>
                  <g class="it it-brush" transform="translate(323 262)"><rect x="-2" y="-3" width="4" height="16" rx="1.5" fill="#c9a27a" /><rect x="-2.6" y="13" width="5.2" height="4" fill="#9a958c" /><path d="M-3 17 Q0 29 3 17 Z" fill="#e2572b" /></g>
        <g class="it it-pig" data-s="1.6" transform="translate(326 268) scale(1.6)"><ellipse cx="0" cy="0" rx="13" ry="10" fill="#f6a5b8" stroke="#d9667f" stroke-width="2.2" /><path d="M-7 -8 L-4 -14 L-1 -9 Z" fill="#f6a5b8" stroke="#d9667f" stroke-width="1.8" stroke-linejoin="round" /><circle cx="12" cy="1" r="4.2" fill="#f39bb0" stroke="#d9667f" stroke-width="1.8" /><circle cx="11" cy="0.3" r="0.9" fill="#d9667f" /><circle cx="13.4" cy="0.3" r="0.9" fill="#d9667f" /><circle cx="5" cy="-4" r="1.3" fill="#3a2a1f" /><rect x="-5" y="-11" width="8" height="2.4" rx="1.2" fill="#8a3d50" /><path d="M-8 9 v4 M-2 9.6 v4 M4 9.6 v4 M9 8.6 v4" stroke="#d9667f" stroke-width="2.4" stroke-linecap="round" /><path d="M-13 -1 q-5 -2 -3 -5 q2 -2 1 1" fill="none" stroke="#d9667f" stroke-width="1.6" stroke-linecap="round" /></g>
        <!-- Agent props (scenes.ts): drawn pointing down the arm, so .point-r aims them sideways. -->
        <g class="it it-flashlight" data-s="1.6" transform="translate(326 268) scale(1.6)"><rect x="-3.5" y="-8" width="7" height="20" rx="2" fill="#3a3835" stroke="#1c1b19" stroke-width="1.5" /><path d="M-6 12 H6 L5 19 H-5 Z" fill="#6b6860" stroke="#1c1b19" stroke-width="1.5" stroke-linejoin="round" /><rect x="-4.5" y="18.5" width="9" height="2.5" rx="1" fill="#ffe27a" /><rect x="-1.5" y="-2" width="3" height="4" rx="1" fill="#e2572b" /><circle class="tip" cx="0" cy="22" r="0.6" fill="none" /></g>
        <g class="it it-remote" data-s="1.5" transform="translate(326 268) scale(1.5)"><rect x="-5" y="-6" width="10" height="24" rx="3" fill="#2c2b33" stroke="#1c1b19" stroke-width="1.5" /><circle cx="0" cy="12" r="2.4" fill="#e2572b" /><path d="M-2.5 3 h5 M-2.5 6.5 h5" stroke="#8a8794" stroke-width="1.6" stroke-linecap="round" /><circle cx="0" cy="17" r="1.2" fill="#7fe3ff" /><circle class="tip" cx="0" cy="19" r="0.6" fill="none" /></g>
        <g class="it it-magnifier" data-s="1.5" transform="translate(326 268) scale(1.5)"><rect x="-2" y="-8" width="4" height="12" rx="1.5" fill="#9c6b38" stroke="#6b4a26" stroke-width="1" /><circle cx="0" cy="13" r="8" fill="#bfe6ff" fill-opacity="0.5" stroke="#6b6860" stroke-width="2.5" /><path d="M-3.5 9 q2 -2.4 5.5 -1.2" stroke="#ffffff" stroke-width="1.4" fill="none" stroke-linecap="round" /><circle class="tip" cx="0" cy="13" r="0.6" fill="none" /></g>
        <g class="it it-popcorn" data-s="1.6" transform="translate(326 268) scale(1.6)"><path d="M-9 -4 L9 -4 L6 14 L-6 14 Z" fill="#fffaf2" stroke="#d8383a" stroke-width="1.6" stroke-linejoin="round" /><path d="M-4 -4 L-3.2 14 M2.2 -4 L1.8 14" stroke="#d8383a" stroke-width="3" /><circle cx="-6" cy="-6" r="3.2" fill="#fff3c4" /><circle cx="-1" cy="-8" r="3.6" fill="#fff8dc" /><circle cx="4.5" cy="-6.5" r="3.3" fill="#fff3c4" /><circle cx="1" cy="-4.5" r="3" fill="#ffeaa0" /></g>
        <!-- Wrench in his right hand: only shown during skits (.holding). -->
        <g class="held-tool">
          <g class="tool">
            <g transform="translate(304 232) scale(1.3)">
              <g transform="rotate(-35 20 20)">
                <rect x="16.5" y="15" width="7" height="24" rx="3.5" fill="#c9c4ba" stroke="#6b6860" stroke-width="2.5" />
                <path d="M11 9 A9 9 0 0 0 29 9 L29 2 L24 2 L24 8 L16 8 L16 2 L11 2 Z" fill="#c9c4ba" stroke="#6b6860" stroke-width="2.5" stroke-linejoin="round" />
              </g>
            </g>
          </g>
        </g>
      </g>
      <g class="leg leg-l"><rect x="184" y="290" width="34" height="36" rx="14" fill="#f1ebe2" stroke="#e2572b" stroke-width="9" /></g>
      <g class="leg leg-r"><rect x="242" y="290" width="34" height="36" rx="14" fill="#f1ebe2" stroke="#e2572b" stroke-width="9" /></g>
      <g class="antenna">
        <line x1="230" y1="112" x2="230" y2="80" stroke="#e2572b" stroke-width="9" stroke-linecap="round" />
        <circle cx="230" cy="72" r="13" fill="#e2572b" />
      </g>
      <rect x="152" y="110" width="156" height="196" rx="66" fill="#f1ebe2" stroke="#e2572b" stroke-width="10" />
      <ellipse cx="230" cy="255" rx="50" ry="40" fill="#fffaf2" />
      <!-- Mouth: hidden by default; opens for yawns, sneezes and sips. -->
      <ellipse class="mouth" cx="230" cy="213" rx="10" ry="9" fill="#3a2a1f" />
      <g class="eye eye-l" data-cx="198" data-cy="172">
        <circle cx="198" cy="172" r="26" fill="#ffffff" stroke="#e2572b" stroke-width="9" />
        <g class="pupil">
          <circle cx="198" cy="172" r="11" fill="#e2572b" />
          <circle cx="201" cy="168" r="3.5" fill="#ffffff" />
        </g>
      </g>
      <g class="eye eye-r" data-cx="262" data-cy="172">
        <circle cx="262" cy="172" r="26" fill="#ffffff" stroke="#e2572b" stroke-width="9" />
        <g class="pupil">
          <circle cx="262" cy="172" r="11" fill="#e2572b" />
          <circle cx="265" cy="168" r="3.5" fill="#ffffff" />
        </g>
      </g>
      <!-- Angry eyebrows (.angry), hidden otherwise. -->
      <g class="brows" stroke="#1c1b19" stroke-width="8" stroke-linecap="round">
        <path d="M170 136 L214 152" />
        <path d="M290 136 L246 152" />
      </g>
      <!-- Dancer costume (.costume): pink tutu, bow tie, top hat over the antenna. -->
      <g class="costume">
        <path d="M140 285 Q150 301 162 288 Q172 303 186 289 Q197 304 210 289 Q220 304 233 289 Q245 304 257 289 Q268 303 280 288 Q292 302 304 287 Q314 300 320 284 Q300 268 230 268 Q160 268 140 285 Z" fill="#ffb3c7" stroke="#e2572b" stroke-width="3" stroke-linejoin="round" />
        <path d="M150 284 Q190 276 230 276 Q270 276 310 284" fill="none" stroke="#ff8fb0" stroke-width="2.5" />
        <path d="M230 207 L213 198 L213 216 Z M230 207 L247 198 L247 216 Z" fill="#e2572b" stroke="#b8472a" stroke-width="2" stroke-linejoin="round" />
        <circle cx="230" cy="207" r="4.5" fill="#b8472a" />
        <ellipse cx="230" cy="113" rx="46" ry="7" fill="#1c1b19" />
        <rect x="203" y="66" width="54" height="47" rx="5" fill="#1c1b19" />
        <rect x="203" y="99" width="54" height="8" fill="#e2572b" />
        <path d="M212 72 L212 96" stroke="#3a3835" stroke-width="3" stroke-linecap="round" />
      </g>
      <!-- Skit expressions, hidden by default: blush, sweat drop, "!" bubble. -->
      <g class="blush">
        <ellipse cx="188" cy="212" rx="13" ry="6" fill="#f39b8a" />
        <ellipse cx="272" cy="212" rx="13" ry="6" fill="#f39b8a" />
      </g>
      <path class="sweat" d="M170 108 Q161 122 170 127 Q179 122 170 108 Z" fill="#8fd0f5" stroke="#3a8fc7" stroke-width="2.5" />
      <g class="alert-mark">
        <circle cx="304" cy="76" r="19" fill="#ffcf5c" stroke="#e2572b" stroke-width="5" />
        <rect x="301" y="63" width="6" height="16" rx="3" fill="#e2572b" />
        <circle cx="304" cy="86" r="3.6" fill="#e2572b" />
      </g>
      <!-- Front arm: a copy of the right arm drawn in front of the body, swapped in for
           moves that cross the body (sipping, chest tap). Rotated by script around the
           shoulder (308,205) via the transform attribute, so its pivot is exact. -->
      <g class="front-arm" transform="rotate(0 308 205)">
        <rect x="298" y="196" width="34" height="66" rx="17" fill="#f1ebe2" stroke="#e2572b" stroke-width="9" transform="rotate(-22 315 229)" />
        <!-- Oil mug with a bendy straw. Script keeps it upright (counter-rotates it by the
             arm angle); at the 45deg sip pose the straw tip lands exactly on his mouth. -->
        <g class="mug" transform="translate(326 268) rotate(0) scale(1.8)">
          <path d="M3 -4 L3 -23 Q3 -27.4 -1.5 -27.4 L-25 -27.4" fill="none" stroke="#e2572b" stroke-width="3.9" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M3 -4 L3 -23 Q3 -27.4 -1.5 -27.4 L-25 -27.4" fill="none" stroke="#fffaf2" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" />
          <path class="straw-oil" d="M3 -4 L3 -23 Q3 -27.4 -1.5 -27.4 L-25 -27.4" fill="none" stroke="#3a2a1f" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" />
          <rect x="-10" y="-12" width="20" height="22" rx="4" fill="#fffaf2" stroke="#e2572b" stroke-width="2.6" />
          <path d="M10 -6 Q17 -6 17 1 Q17 8 10 8" fill="none" stroke="#e2572b" stroke-width="2.6" />
          <rect x="-7" y="-10" width="14" height="3" rx="1.2" fill="#3a2a1f" />
        </g>
        <!-- Front copies of the props (kept upright by armTo). -->
        <g class="it it-book upright" data-s="1.6" transform="translate(326 268) scale(1.6)"><path d="M0 -8 Q-7 -11 -14 -8 L-14 8 Q-7 5 0 8 Q7 5 14 8 L14 -8 Q7 -11 0 -8 Z" fill="#fffaf2" stroke="#e2572b" stroke-width="2.4" stroke-linejoin="round" /><path d="M0 -8 V8" stroke="#e2572b" stroke-width="2" /><path class="page-lines" d="M-11 -4 H-3 M-11 0 H-3 M-11 4 H-5 M3 -4 H11 M3 0 H11 M3 4 H9" stroke="#c9c4ba" stroke-width="1.4" /></g>
        <g class="it it-cloth upright" data-s="1.5" transform="translate(326 268) scale(1.5)"><path d="M-10 -8 Q0 -13 10 -8 Q13 0 9 9 Q0 12 -9 9 Q-13 0 -10 -8 Z" fill="#ffcf5c" stroke="#c98a12" stroke-width="2" stroke-linejoin="round" /><path d="M-5 -5 Q-2 0 -6 6 M2 -6 Q5 0 1 7" fill="none" stroke="#c98a12" stroke-width="1.4" stroke-linecap="round" /></g>
        <g class="it it-can upright" data-s="1.5" transform="translate(326 268) scale(1.5)"><path d="M8 -1 L21 -10" stroke="#3a8fc7" stroke-width="3.2" stroke-linecap="round" /><rect x="-10" y="-8" width="19" height="16" rx="3" fill="#8fd0f5" stroke="#3a8fc7" stroke-width="2.4" /><path d="M-10 -4 Q-17 0 -10 5" fill="none" stroke="#3a8fc7" stroke-width="2.4" /></g>
        <g class="it it-pen upright" data-s="1.4" transform="translate(326 268) scale(1.4)"><rect x="-3" y="-12" width="6" height="20" rx="2" fill="#ffe066" stroke="#c98a12" stroke-width="1.8" /><path d="M-3 -12 L0 -17 L3 -12 Z" fill="#ffcf00" stroke="#c98a12" stroke-width="1.4" stroke-linejoin="round" /></g>
        <g class="it it-box upright" data-s="1.6" transform="translate(326 268) scale(1.6)"><rect x="-12" y="-10" width="24" height="20" rx="2" fill="#d9a066" stroke="#9c6b38" stroke-width="2" /><rect x="-3" y="-10" width="6" height="20" fill="#e2572b" opacity="0.85" /><path d="M-12 -4 H12" stroke="#9c6b38" stroke-width="1.2" /></g>
        <g class="it it-pig upright" data-s="1.6" transform="translate(326 268) scale(1.6)"><ellipse cx="0" cy="0" rx="13" ry="10" fill="#f6a5b8" stroke="#d9667f" stroke-width="2.2" /><path d="M-7 -8 L-4 -14 L-1 -9 Z" fill="#f6a5b8" stroke="#d9667f" stroke-width="1.8" stroke-linejoin="round" /><circle cx="12" cy="1" r="4.2" fill="#f39bb0" stroke="#d9667f" stroke-width="1.8" /><circle cx="11" cy="0.3" r="0.9" fill="#d9667f" /><circle cx="13.4" cy="0.3" r="0.9" fill="#d9667f" /><circle cx="5" cy="-4" r="1.3" fill="#3a2a1f" /><rect x="-5" y="-11" width="8" height="2.4" rx="1.2" fill="#8a3d50" /><path d="M-8 9 v4 M-2 9.6 v4 M4 9.6 v4 M9 8.6 v4" stroke="#d9667f" stroke-width="2.4" stroke-linecap="round" /><path d="M-13 -1 q-5 -2 -3 -5 q2 -2 1 1" fill="none" stroke="#d9667f" stroke-width="1.6" stroke-linecap="round" /></g>
        <!-- Thumb nub for the thumbs-up (front arm, so it's never hidden behind his head). -->
        <circle class="it it-thumb" cx="322" cy="262" r="8" fill="#f1ebe2" stroke="#e2572b" stroke-width="5" />
      </g>
      <!-- Front copy of the LEFT arm (hanging with both arms up, etc.). -->
      <g class="front-arm-l" transform="rotate(0 152 205)">
        <rect x="128" y="196" width="34" height="66" rx="17" fill="#f1ebe2" stroke="#e2572b" stroke-width="9" transform="rotate(22 145 229)" />
      </g>
      <!-- Accessories (.acc-<name>): hats sit on his head, glasses on his eyes. -->
      <g class="acc acc-glasses-g" fill="none" stroke="#1c1b19" stroke-width="5" stroke-linecap="round">
        <circle cx="198" cy="172" r="31" /><circle cx="262" cy="172" r="31" /><path d="M228 166 Q230 160 232 166 M167 164 L150 156 M293 164 L310 156" />
      </g>
      <g class="acc acc-shades-g">
        <rect x="164" y="150" width="66" height="42" rx="17" fill="#1c1b19" opacity="0.92" /><rect x="230" y="150" width="66" height="42" rx="17" fill="#1c1b19" opacity="0.92" />
        <path d="M226 160 H234" stroke="#1c1b19" stroke-width="6" /><path d="M176 160 L192 156 M242 160 L258 156" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round" opacity="0.7" />
      </g>
      <g class="acc acc-cap-g">
        <path d="M178 130 Q180 92 230 90 Q280 92 282 130 Z" fill="#e2572b" stroke="#b8472a" stroke-width="4" stroke-linejoin="round" />
        <path d="M276 124 Q322 120 334 134 Q302 140 270 134 Z" fill="#b8472a" /><circle cx="230" cy="92" r="5" fill="#b8472a" />
      </g>
      <g class="acc acc-beanie-g">
        <path d="M172 134 Q172 82 230 80 Q288 82 288 134 Z" fill="#3a8fc7" stroke="#2a6c96" stroke-width="4" stroke-linejoin="round" />
        <rect x="168" y="120" width="124" height="20" rx="9" fill="#2a6c96" /><path d="M190 124 v12 M206 124 v12 M222 124 v12 M238 124 v12 M254 124 v12 M270 124 v12" stroke="#3a8fc7" stroke-width="3" />
        <circle cx="230" cy="74" r="14" fill="#fffaf2" stroke="#c9c4ba" stroke-width="3" />
      </g>
      <g class="acc acc-party-g">
        <path d="M198 124 L230 40 L262 124 Z" fill="#ffcf5c" stroke="#c98a12" stroke-width="4" stroke-linejoin="round" />
        <path d="M212 88 L248 100 M220 66 L242 74 M204 108 L256 120" stroke="#e2572b" stroke-width="5" stroke-linecap="round" /><circle cx="230" cy="40" r="9" fill="#e2572b" />
      </g>
      <g class="acc acc-santa-g">
        <path d="M178 130 Q188 74 246 74 Q298 74 320 116 L304 122 Q288 98 264 102 Q282 120 282 130 Z" fill="#d8383a" stroke="#a82325" stroke-width="3" stroke-linejoin="round" />
        <rect x="168" y="118" width="124" height="22" rx="11" fill="#fffaf2" /><circle cx="314" cy="120" r="11" fill="#fffaf2" />
      </g>
      <g class="acc acc-hardhat-g">
        <path d="M176 128 Q178 84 230 82 Q282 84 284 128 Z" fill="#ffcf5c" stroke="#c98a12" stroke-width="4" stroke-linejoin="round" />
        <rect x="166" y="120" width="128" height="14" rx="7" fill="#ffcf5c" stroke="#c98a12" stroke-width="4" /><path d="M230 84 V120" stroke="#c98a12" stroke-width="5" />
      </g>
      <!-- Wardrobe-only items (bought with tokens in the pocket, see pocket.ts). -->
      <g class="acc acc-headphones-g">
        <path d="M160 166 Q156 72 230 70 Q304 72 300 166" fill="none" stroke="#2c2b33" stroke-width="10" stroke-linecap="round" />
        <rect x="144" y="146" width="26" height="50" rx="12" fill="#e2572b" stroke="#2c2b33" stroke-width="5" />
        <rect x="290" y="146" width="26" height="50" rx="12" fill="#e2572b" stroke="#2c2b33" stroke-width="5" />
      </g>
      <g class="acc acc-crown-g">
        <path d="M186 130 L180 84 L206 104 L230 72 L254 104 L280 84 L274 130 Z" fill="#ffcf5c" stroke="#c98a12" stroke-width="4" stroke-linejoin="round" />
        <rect x="184" y="118" width="92" height="12" rx="4" fill="#f0b43c" />
        <circle cx="230" cy="102" r="6" fill="#d8383a" /><circle cx="206" cy="112" r="4" fill="#3a8fc7" /><circle cx="254" cy="112" r="4" fill="#3a8fc7" />
      </g>
      <g class="acc acc-bowtie-g">
        <path d="M230 207 L211 196 L211 218 Z M230 207 L249 196 L249 218 Z" fill="#3a5fc7" stroke="#2a3f8a" stroke-width="2.5" stroke-linejoin="round" />
        <circle cx="230" cy="207" r="5" fill="#2a3f8a" />
      </g>
      <!-- Agent costumes (scenes.ts): police cap for finding things, 3D glasses at the movies. -->
      <g class="acc acc-police-g">
        <path d="M176 126 Q178 88 230 86 Q282 88 284 126 Z" fill="#26408b" stroke="#16285c" stroke-width="4" stroke-linejoin="round" />
        <rect x="170" y="117" width="120" height="14" rx="6" fill="#16285c" />
        <path d="M184 131 Q230 146 276 131 Z" fill="#1c1b19" />
        <path d="M230 96 l5 6 7 1 -5 5 1 7 -8 -4 -8 4 1 -7 -5 -5 7 -1 z" fill="#ffcf5c" stroke="#c98a12" stroke-width="1.5" stroke-linejoin="round" />
      </g>
      <g class="acc acc-3d-g">
        <rect x="164" y="152" width="62" height="38" rx="8" fill="#e83a3a" fill-opacity="0.7" stroke="#f1ebe2" stroke-width="5" />
        <rect x="234" y="152" width="62" height="38" rx="8" fill="#3aa0e8" fill-opacity="0.7" stroke="#f1ebe2" stroke-width="5" />
        <path d="M226 166 H234 M164 162 L150 156 M296 162 L310 156" stroke="#f1ebe2" stroke-width="5" stroke-linecap="round" />
      </g>
      <g class="acc acc-nightcap-g">
        <path d="M178 130 Q188 74 246 74 Q298 74 320 116 L304 122 Q288 98 264 102 Q282 120 282 130 Z" fill="#3a5fc7" stroke="#2a3f8a" stroke-width="3" stroke-linejoin="round" />
        <rect x="168" y="118" width="124" height="22" rx="11" fill="#fffaf2" /><circle cx="314" cy="120" r="10" fill="#ffcf5c" /><path d="M236 92 l3 6 6 1 -5 4 1 6 -5 -3 -5 3 1 -6 -5 -4 6 -1 z" fill="#ffcf5c" />
      </g>
    </g>
  </g>
</g>
`;
