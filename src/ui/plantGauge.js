const STYLES = `
  .plant-box { width: 200px; margin: 0 auto; }
  .plant-svg { width: 100%; height: auto; display: block; overflow: visible; }
  .plant-part {
    transform-box: fill-box;
    transform-origin: center bottom;
    opacity: 0;
    transform: scale(0.1);
    transition: transform 0.55s cubic-bezier(0.22, 1.25, 0.36, 1), opacity 0.35s ease;
  }
  .plant-svg[data-stage="1"] .stage-1,
  .plant-svg[data-stage="2"] .stage-1, .plant-svg[data-stage="2"] .stage-2,
  .plant-svg[data-stage="3"] .stage-1, .plant-svg[data-stage="3"] .stage-2, .plant-svg[data-stage="3"] .stage-3,
  .plant-svg[data-stage="4"] .stage-1, .plant-svg[data-stage="4"] .stage-2, .plant-svg[data-stage="4"] .stage-3, .plant-svg[data-stage="4"] .stage-4,
  .plant-svg[data-stage="5"] .stage-1, .plant-svg[data-stage="5"] .stage-2, .plant-svg[data-stage="5"] .stage-3, .plant-svg[data-stage="5"] .stage-4, .plant-svg[data-stage="5"] .stage-5 {
    opacity: 1;
    transform: scale(1);
  }
  .plant-svg[data-stage="5"] .flower-bloom {
    animation: bloomPop 0.7s cubic-bezier(0.2, 1.4, 0.3, 1) forwards, gentleSway 2.4s ease-in-out 0.7s infinite;
  }
  @keyframes bloomPop {
    0% { transform: scale(0.2) rotate(-15deg); }
    100% { transform: scale(1.08) rotate(0deg); }
  }
  @keyframes gentleSway {
    0%, 100% { transform: rotate(0deg); }
    50% { transform: rotate(3deg); }
  }
`;

export function createPlantGauge(container) {
  if (!document.getElementById("plant-gauge-style")) {
    const style = document.createElement("style");
    style.id = "plant-gauge-style";
    style.textContent = STYLES;
    document.head.appendChild(style);
  }

  container.innerHTML = `
    <div class="plant-box">
      <svg class="plant-svg" data-stage="0" viewBox="0 0 200 220" aria-label="成長アニメーション">
        <path class="plant-part stage-1" d="M100 165 Q98 145 100 132" stroke="#2e7d32" stroke-width="6" fill="none" stroke-linecap="round" />
        <path class="plant-part stage-2" d="M100 135 Q96 108 100 84" stroke="#2e7d32" stroke-width="6" fill="none" stroke-linecap="round" />
        <ellipse class="plant-part stage-2" cx="84" cy="126" rx="16" ry="8" transform="rotate(-25 84 126)" fill="#4caf50" />
        <ellipse class="plant-part stage-3" cx="118" cy="114" rx="18" ry="9" transform="rotate(25 118 114)" fill="#43a047" />
        <ellipse class="plant-part stage-3" cx="82" cy="98" rx="16" ry="8" transform="rotate(-30 82 98)" fill="#66bb6a" />
        <g class="plant-part stage-4" style="transform-origin: 100px 84px;">
          <circle cx="100" cy="74" r="13" fill="#ec407a" />
        </g>
        <g class="plant-part stage-5 flower-bloom" style="transform-origin: 100px 72px;">
          <circle cx="100" cy="52" r="15" fill="#ff7043" />
          <circle cx="120" cy="66" r="15" fill="#ff7043" />
          <circle cx="112" cy="89" r="15" fill="#ff7043" />
          <circle cx="88" cy="89" r="15" fill="#ff7043" />
          <circle cx="80" cy="66" r="15" fill="#ff7043" />
          <circle cx="100" cy="72" r="12" fill="#ffd54f" />
        </g>
        <ellipse cx="100" cy="166" rx="44" ry="9" fill="#5d4037" />
        <polygon points="56,166 144,166 132,208 68,208" fill="#d87a4a" />
      </svg>
    </div>
  `;

  const svg = container.querySelector(".plant-svg");
  return {
    setStage(stage) {
      const clamped = Math.max(0, Math.min(5, Number(stage) || 0));
      svg.dataset.stage = String(clamped);
    },
  };
}
