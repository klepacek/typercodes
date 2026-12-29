export type SeasonalSpriteKind =
  | "snowflake"
  | "ghost"
  | "bat"
  | "heart"
  | "flower"
  | "petal"
  | "sun"
  | "wave"
  | "spark";

export function drawSnowflake(ctx: CanvasRenderingContext2D, r: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, r * 0.14);
  ctx.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    const b1 = r * 0.52;
    const b2 = r * 0.76;
    ctx.moveTo(0, -b1);
    ctx.lineTo(-r * 0.26, -(b1 + r * 0.22));
    ctx.moveTo(0, -b1);
    ctx.lineTo(r * 0.26, -(b1 + r * 0.22));
    ctx.moveTo(0, -b2);
    ctx.lineTo(-r * 0.18, -(b2 + r * 0.16));
    ctx.moveTo(0, -b2);
    ctx.lineTo(r * 0.18, -(b2 + r * 0.16));
    ctx.stroke();
    ctx.restore();
  }
}

export function drawGhost(ctx: CanvasRenderingContext2D, s: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, -s * 0.2, s * 0.65, Math.PI, 0, false);
  ctx.lineTo(s * 0.65, s * 0.58);
  ctx.quadraticCurveTo(s * 0.44, s * 0.36, s * 0.22, s * 0.58);
  ctx.quadraticCurveTo(0, s * 0.36, -s * 0.22, s * 0.58);
  ctx.quadraticCurveTo(-s * 0.44, s * 0.36, -s * 0.65, s * 0.58);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "rgba(18, 14, 29, 0.75)";
  ctx.beginPath();
  ctx.ellipse(-s * 0.22, -s * 0.2, s * 0.11, s * 0.15, 0, 0, Math.PI * 2);
  ctx.ellipse(s * 0.22, -s * 0.2, s * 0.11, s * 0.15, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawBat(
  ctx: CanvasRenderingContext2D,
  s: number,
  flap: number,
  color: string
) {
  ctx.fillStyle = color;
  const wingLift = flap * s * 0.38;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.22, s * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-s * 0.16, -s * 0.2);
  ctx.lineTo(-s * 0.24, -s * 0.48);
  ctx.lineTo(-s * 0.02, -s * 0.26);
  ctx.moveTo(s * 0.16, -s * 0.2);
  ctx.lineTo(s * 0.24, -s * 0.48);
  ctx.lineTo(s * 0.02, -s * 0.26);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-s * 0.14, -s * 0.05);
  ctx.quadraticCurveTo(-s * 0.7, -s * 0.6 - wingLift, -s * 1.15, -s * 0.08 - wingLift);
  ctx.quadraticCurveTo(-s * 0.78, s * 0.05 - wingLift * 0.4, -s * 0.52, s * 0.22);
  ctx.quadraticCurveTo(-s * 0.34, s * 0.05, -s * 0.14, s * 0.16);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(s * 0.14, -s * 0.05);
  ctx.quadraticCurveTo(s * 0.7, -s * 0.6 - wingLift, s * 1.15, -s * 0.08 - wingLift);
  ctx.quadraticCurveTo(s * 0.78, s * 0.05 - wingLift * 0.4, s * 0.52, s * 0.22);
  ctx.quadraticCurveTo(s * 0.34, s * 0.05, s * 0.14, s * 0.16);
  ctx.closePath();
  ctx.fill();
}

export function drawHeart(ctx: CanvasRenderingContext2D, size: number, color: string) {
  ctx.fillStyle = color;
  const s = size * 0.72;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.85);
  ctx.bezierCurveTo(-s * 1.45, -s * 0.1, -s * 1.15, -s * 1.35, 0, -s * 0.38);
  ctx.bezierCurveTo(s * 1.15, -s * 1.35, s * 1.45, -s * 0.1, 0, s * 0.85);
  ctx.closePath();
  ctx.fill();
}

export function drawFlower(ctx: CanvasRenderingContext2D, s: number, color: string) {
  ctx.fillStyle = color;
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / 5);
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.56, s * 0.32, s * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#fde68a";
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

export function drawPetal(ctx: CanvasRenderingContext2D, s: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.8);
  ctx.quadraticCurveTo(s * 0.65, -s * 0.15, 0, s * 0.8);
  ctx.quadraticCurveTo(-s * 0.65, -s * 0.15, 0, -s * 0.8);
  ctx.closePath();
  ctx.fill();
}

export function drawSun(ctx: CanvasRenderingContext2D, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.46, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.2, r * 0.14);
  ctx.lineCap = "round";
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * r * 0.68, Math.sin(angle) * r * 0.68);
    ctx.lineTo(Math.cos(angle) * r * 1.0, Math.sin(angle) * r * 1.0);
    ctx.stroke();
  }
}

export function drawWave(ctx: CanvasRenderingContext2D, s: number, color: string) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  for (const dy of [-3, 3]) {
    ctx.beginPath();
    ctx.moveTo(-s, dy);
    ctx.quadraticCurveTo(-s * 0.5, dy - 4.2, 0, dy);
    ctx.quadraticCurveTo(s * 0.5, dy + 4.2, s, dy);
    ctx.stroke();
  }
}

export function drawSpark(ctx: CanvasRenderingContext2D, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const dist = i % 2 === 0 ? r : r * 0.34;
    const px = Math.cos(angle) * dist;
    const py = Math.sin(angle) * dist;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}
