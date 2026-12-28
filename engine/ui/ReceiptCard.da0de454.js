import { DieterRamsTheme } from '../theme/DieterRamsTheme.081d3545.js';

/**
 * Generates a shareable Swiss-industrial receipt PNG (base64 dataURL)
 * for Bilibili Toy saveImageToAlbum or comment-section flex screenshots.
 */
export function generateReceiptDataUrl({
  gameTitle = 'PEEL LAB // 拆解实验室',
  playerName = '特邀拆解员',
  rankBadge = 'S+ 精密外科手',
  metrics = [],
  footerNote = 'B站 Toy · AI 造游记 EP01',
}) {
  const w = 640;
  const h = 820;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Warm paper card
  ctx.fillStyle = DieterRamsTheme.colors.paper;
  ctx.fillRect(0, 0, w, h);

  // Outer industrial frame
  ctx.strokeStyle = DieterRamsTheme.colors.ink;
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  // Top cobalt header bar
  ctx.fillStyle = DieterRamsTheme.colors.blue;
  ctx.fillRect(26, 26, w - 52, 96);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 30px -apple-system, "PingFang SC", sans-serif';
  ctx.fillText(gameTitle, 52, 84);

  // Player & rank stamp
  ctx.fillStyle = DieterRamsTheme.colors.inkMuted;
  ctx.font = '600 20px monospace';
  ctx.fillText(`OPERATOR // ${playerName}`, 52, 168);

  ctx.fillStyle = DieterRamsTheme.colors.yellow;
  DieterRamsTheme.roundRectPath(ctx, 52, 192, w - 104, 72, 10);
  ctx.fill();
  ctx.strokeStyle = DieterRamsTheme.colors.ink;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = DieterRamsTheme.colors.ink;
  ctx.font = '900 32px -apple-system, "PingFang SC", sans-serif';
  ctx.fillText(rankBadge, 76, 239);

  // Metrics rows
  let y = 320;
  for (const row of metrics) {
    ctx.fillStyle = DieterRamsTheme.colors.inkMuted;
    ctx.font = '600 22px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText(row.label, 52, y);

    ctx.fillStyle = DieterRamsTheme.colors.ink;
    ctx.font = '800 28px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(String(row.value), w - 52, y);
    ctx.textAlign = 'left';

    ctx.strokeStyle = DieterRamsTheme.colors.border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(52, y + 20);
    ctx.lineTo(w - 52, y + 20);
    ctx.stroke();
    y += 74;
  }

  // Footer barcode motif
  ctx.fillStyle = DieterRamsTheme.colors.ink;
  for (let i = 0; i < 36; i++) {
    const bw = (i * 7) % 3 === 0 ? 6 : 3;
    ctx.fillRect(52 + i * 14, h - 118, bw, 36);
  }
  ctx.fillStyle = DieterRamsTheme.colors.inkMuted;
  ctx.font = '600 18px monospace';
  ctx.fillText(footerNote, 52, h - 54);

  return c.toDataURL('image/png');
}
