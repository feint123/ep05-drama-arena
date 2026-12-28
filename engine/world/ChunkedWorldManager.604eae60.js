/**
 * Seamless 2D Chunked World Streaming & LRU Offscreen Cache Manager (v1.0)
 * Inspired by marcus-robinson/chunk-map, andersevenrud/TileGame, and zerppa/StreamingTilemap.
 *
 * Eliminates monolithic 4096x4096+ offscreen floor/decal canvases by splitting the world
 * into 512x512 chunks with:
 * - Immediate visible-viewport chunk rendering
 * - Budgeted background prefetch ring (1 chunk/frame) before chunks enter view (zero hitching)
 * - LRU canvas eviction (bounded VRAM footprint)
 * - Seamless chunk-scoped decal stamping
 */
export class ChunkedWorldManager {
  constructor({
    arenaHalf = 2048,
    chunkSize = 512,
    maxCachedChunks = 28,
    prefetchBudgetPerFrame = 1,
    bakeChunk = null,
  } = {}) {
    this.arenaHalf = arenaHalf;
    this.worldSize = arenaHalf * 2;
    this.chunkSize = chunkSize;
    this.chunksPerAxis = Math.ceil(this.worldSize / chunkSize);
    this.maxCachedChunks = Math.max(16, maxCachedChunks);
    this.prefetchBudgetPerFrame = Math.max(1, prefetchBudgetPerFrame);
    this.bakeChunk = bakeChunk;

    /** @type {Map<string, { key: string, cx: number, cy: number, canvas: HTMLCanvasElement, decalCanvas: HTMLCanvasElement|null, lastUsedFrame: number }>} */
    this.cache = new Map();
    this._prefetchQueue = [];
    this._prefetchSet = new Set();
    this._frameCounter = 0;

    this.stats = {
      bakes: 0,
      evictions: 0,
      hits: 0,
      misses: 0,
    };
  }

  setBaker(bakeFn) {
    this.bakeChunk = bakeFn;
  }

  reset({ arenaHalf } = {}) {
    if (typeof arenaHalf === 'number' && arenaHalf > 0) {
      this.arenaHalf = arenaHalf;
      this.worldSize = arenaHalf * 2;
      this.chunksPerAxis = Math.ceil(this.worldSize / this.chunkSize);
    }
    this.cache.clear();
    this._prefetchQueue.length = 0;
    this._prefetchSet.clear();
    this._frameCounter = 0;
    this.stats = { bakes: 0, evictions: 0, hits: 0, misses: 0 };
  }

  _chunkKey(cx, cy) {
    return `${cx},${cy}`;
  }

  _worldToChunkCoord(w) {
    return Math.floor((w + this.arenaHalf) / this.chunkSize);
  }

  _isValidChunk(cx, cy) {
    return cx >= 0 && cx < this.chunksPerAxis && cy >= 0 && cy < this.chunksPerAxis;
  }

  _getChunkRect(cx, cy) {
    const worldX = -this.arenaHalf + cx * this.chunkSize;
    const worldY = -this.arenaHalf + cy * this.chunkSize;
    const width = Math.min(this.chunkSize, this.arenaHalf - worldX);
    const height = Math.min(this.chunkSize, this.arenaHalf - worldY);
    return { cx, cy, worldX, worldY, width, height };
  }

  _evictIfNeeded() {
    while (this.cache.size >= this.maxCachedChunks) {
      let oldestKey = null;
      let oldestFrame = Infinity;
      for (const [key, entry] of this.cache.entries()) {
        if (entry.lastUsedFrame < oldestFrame) {
          oldestFrame = entry.lastUsedFrame;
          oldestKey = key;
        }
      }
      if (!oldestKey) break;
      this.cache.delete(oldestKey);
      this.stats.evictions++;
    }
  }

  _bakeAndStore(cx, cy) {
    const key = this._chunkKey(cx, cy);
    const existing = this.cache.get(key);
    if (existing) {
      existing.lastUsedFrame = this._frameCounter;
      return existing;
    }

    this._evictIfNeeded();
    const rect = this._getChunkRect(cx, cy);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, rect.width);
    canvas.height = Math.max(1, rect.height);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = false;
      if (typeof this.bakeChunk === 'function') {
        this.bakeChunk(ctx, rect);
      }
    }

    const entry = {
      key,
      cx,
      cy,
      worldX: rect.worldX,
      worldY: rect.worldY,
      width: rect.width,
      height: rect.height,
      canvas,
      decalCanvas: null,
      lastUsedFrame: this._frameCounter,
    };
    this.cache.set(key, entry);
    this.stats.bakes++;
    return entry;
  }

  /**
   * Immediately pre-warm a ring of chunks around world point (wx, wy) on startup.
   */
  prewarmAround(wx = 0, wy = 0, radiusChunks = 1) {
    const centerCx = this._worldToChunkCoord(wx);
    const centerCy = this._worldToChunkCoord(wy);
    for (let dy = -radiusChunks; dy <= radiusChunks; dy++) {
      for (let dx = -radiusChunks; dx <= radiusChunks; dx++) {
        const cx = centerCx + dx;
        const cy = centerCy + dy;
        if (this._isValidChunk(cx, cy)) {
          this._bakeAndStore(cx, cy);
        }
      }
    }
  }

  _enqueuePrefetch(cx, cy) {
    if (!this._isValidChunk(cx, cy)) return;
    const key = this._chunkKey(cx, cy);
    if (this.cache.has(key) || this._prefetchSet.has(key)) return;
    this._prefetchSet.add(key);
    this._prefetchQueue.push({ cx, cy, key });
  }

  /**
   * Render all visible chunks intersecting [camX, camX+viewW] x [camY, camY+viewH],
   * and incrementally prefetch outer-ring chunks within per-frame budget.
   */
  renderVisible(ctx, camX, camY, viewW, viewH) {
    this._frameCounter++;
    const minCx = Math.max(0, this._worldToChunkCoord(camX));
    const maxCx = Math.min(this.chunksPerAxis - 1, this._worldToChunkCoord(camX + viewW));
    const minCy = Math.max(0, this._worldToChunkCoord(camY));
    const maxCy = Math.min(this.chunksPerAxis - 1, this._worldToChunkCoord(camY + viewH));

    // 1. Draw all currently visible chunks
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const key = this._chunkKey(cx, cy);
        let entry = this.cache.get(key);
        if (entry) {
          this.stats.hits++;
          entry.lastUsedFrame = this._frameCounter;
        } else {
          this.stats.misses++;
          entry = this._bakeAndStore(cx, cy);
        }
        ctx.drawImage(entry.canvas, entry.worldX, entry.worldY);
        if (entry.decalCanvas) {
          ctx.drawImage(entry.decalCanvas, entry.worldX, entry.worldY);
        }
      }
    }

    // 2. Queue 1-chunk outer prefetch ring around the viewport
    for (let cy = minCy - 1; cy <= maxCy + 1; cy++) {
      for (let cx = minCx - 1; cx <= maxCx + 1; cx++) {
        if (cx >= minCx && cx <= maxCx && cy >= minCy && cy <= maxCy) continue;
        this._enqueuePrefetch(cx, cy);
      }
    }

    // 3. Time-sliced background prefetch (at most prefetchBudgetPerFrame chunks/frame)
    let budget = this.prefetchBudgetPerFrame;
    while (budget > 0 && this._prefetchQueue.length > 0) {
      const next = this._prefetchQueue.shift();
      this._prefetchSet.delete(next.key);
      if (!this.cache.has(next.key)) {
        this._bakeAndStore(next.cx, next.cy);
        budget--;
      }
    }
  }

  /**
   * Stamp a persistent ground decal (e.g. scorch mark, ink splat) onto the chunk(s) covering (wx, wy).
   */
  stampDecal(wx, wy, radius, drawFn) {
    if (typeof drawFn !== 'function') return;
    const minCx = Math.max(0, this._worldToChunkCoord(wx - radius));
    const maxCx = Math.min(this.chunksPerAxis - 1, this._worldToChunkCoord(wx + radius));
    const minCy = Math.max(0, this._worldToChunkCoord(wy - radius));
    const maxCy = Math.min(this.chunksPerAxis - 1, this._worldToChunkCoord(wy + radius));

    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const entry = this.cache.get(this._chunkKey(cx, cy));
        if (!entry) continue;
        if (!entry.decalCanvas) {
          const dc = document.createElement('canvas');
          dc.width = entry.width;
          dc.height = entry.height;
          entry.decalCanvas = dc;
        }
        const dctx = entry.decalCanvas.getContext('2d');
        if (!dctx) continue;
        dctx.save();
        dctx.translate(-entry.worldX, -entry.worldY);
        drawFn(dctx);
        dctx.restore();
      }
    }
  }

  getStats() {
    const totalRequests = this.stats.hits + this.stats.misses;
    return {
      cachedChunks: this.cache.size,
      totalChunks: this.chunksPerAxis * this.chunksPerAxis,
      chunksPerAxis: this.chunksPerAxis,
      chunkSize: this.chunkSize,
      worldSize: this.worldSize,
      bakes: this.stats.bakes,
      evictions: this.stats.evictions,
      hitRate: totalRequests > 0 ? +(this.stats.hits / totalRequests).toFixed(3) : 1,
      prefetchQueueLen: this._prefetchQueue.length,
    };
  }
}
