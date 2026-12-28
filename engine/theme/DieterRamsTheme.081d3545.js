/**
 * Dieter Rams / Swiss Geometric Warm-Paper visual tokens shared with botChatVideo.
 */
export const DieterRamsTheme = {
  colors: {
    paper: '#F7F6F2',
    paperDark: '#EAE7DF',
    ink: '#0F172A',
    inkMuted: '#475569',
    blue: '#1D4ED8',
    lavender: '#EEF0FA',
    violet: '#7C3AED',
    yellow: '#FACC15',
    coral: '#F43F5E',
    emerald: '#10B981',
    border: '#D6D3C9',
  },

  drawBlueprintBackground(ctx, width, height, gridStep = 24) {
    ctx.fillStyle = this.colors.paper;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.045)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= width; x += gridStep) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, height);
    }
    for (let y = 0; y <= height; y += gridStep) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(width, y + 0.5);
    }
    ctx.stroke();
    ctx.restore();
  },

  roundRectPath(ctx, x, y, w, h, r = 12) {
    const radius = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  },
};
