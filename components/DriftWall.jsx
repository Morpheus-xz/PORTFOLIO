import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import './DriftWall.css';

/*
 * React Bits "DriftWall", adapted for this site:
 *  - driven by the shared gsap.ticker (no own rAF) and paused while offscreen or the tab is hidden
 *  - pointer hit-testing throttled to once per frame, and only after the pointer actually moved
 *  - copies capped at 4 per column; each item is focusable / announced exactly once, all duplicates are
 *    aria-hidden with tabIndex -1
 *  - tap or focus activates a tile like hover does; the active tile shows a caption
 *  - colours come from the theme tokens; will-change only while the wall is on screen; Safari mask fallback
 */

const columnFactor = (index, variance) => {
  const pseudo = ((index * 0.6180339887 + 0.35) % 1) * 2 - 1;
  return 1 + variance * pseudo;
};

const MAX_COPIES = 4;

const DriftWall = ({
  items = [],
  columns = 5,
  tileWidth = 240,
  tileHeight = 170,
  gap = 16,
  radius = 8,
  tilt = 14,
  turn = -12,
  roll = 0,
  perspective = 1200,
  depth = 120,
  speed = 26,
  direction = 'up',
  variance = 0.4,
  parallax = 0.4,
  pauseOnHover = true,
  lift = 48,
  fade = 0.7,
  dim = 0.6,
  grayscale = true,
  overlayColor = 'var(--color-ink)',
  label = 'Drifting wall of tiles',
  className = '',
  style = null
}) => {
  const containerRef = useRef(null);
  const planeRef = useRef(null);
  const trackRefs = useRef([]);

  const offsetsRef = useRef([]);
  const velocitiesRef = useRef([]);
  const hoveredColRef = useRef(-1);
  const wallHoveredRef = useRef(false);
  const pointerRef = useRef({ x: 0, y: 0 });
  const pointerDampedRef = useRef({ x: 0, y: 0 });
  const pendingHitRef = useRef(null);
  const visibleRef = useRef(false);

  const [containerHeight, setContainerHeight] = useState(600);
  const [activeId, setActiveId] = useState(null);
  const activeIdRef = useRef(null);
  const [reduced, setReduced] = useState(false);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const onChange = e => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Every column holds the full set, rotated so neighbouring columns never line up the same tile.
  // One extra decorative column on each side keeps the tilted plane wider than the view, so its ends
  // always dissolve in the edge mask instead of showing a hard line.
  const totalColumns = columns + 2;
  const columnItems = useMemo(() => {
    const cols = Array.from({ length: totalColumns }, () => []);
    for (let c = 0; c < totalColumns; c++) {
      for (let i = 0; i < items.length; i++) {
        const index = (i + c * 2) % items.length;
        cols[c].push({ item: items[index], index });
      }
    }
    return cols;
  }, [items, totalColumns]);

  const columnMeta = useMemo(() => {
    const unit = tileHeight + gap;
    return columnItems.map(col => {
      const copyHeight = Math.max(unit, col.length * unit);
      const copies = Math.min(MAX_COPIES, Math.max(2, Math.ceil((containerHeight * 1.6) / copyHeight) + 1));
      return { copyHeight, copies };
    });
  }, [columnItems, tileHeight, gap, containerHeight]);

  useLayoutEffect(() => {
    if (!containerRef.current) return;
    const ro = new ResizeObserver(([entry]) => setContainerHeight(entry.contentRect.height || 600));
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  const baseVelocities = useMemo(() => {
    const dirSign = direction === 'up' ? 1 : -1;
    return columnItems.map((_, c) => speed * columnFactor(c, variance) * dirSign * (c % 2 === 0 ? 1 : -1));
  }, [columnItems, speed, direction, variance]);

  useEffect(() => {
    offsetsRef.current = columnMeta.map((meta, c) => meta.copyHeight * ((c * 0.37) % 1));
    velocitiesRef.current = columnItems.map(() => 0);
  }, [columnMeta, columnItems]);

  const activate = useCallback((id, col) => {
    activeIdRef.current = id;
    hoveredColRef.current = col;
    setActiveId(id);
  }, []);

  const release = useCallback(() => {
    activeIdRef.current = null;
    hoveredColRef.current = -1;
    setActiveId(null);
  }, []);

  // Run only while on screen.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        visibleRef.current = entry.isIntersecting;
        setLive(entry.isIntersecting);
      },
      { rootMargin: '120px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const applyPlane = (px, py) => {
      const plane = planeRef.current;
      if (!plane) return;
      plane.style.transform =
        `translate(-50%, -50%) scale(1.18) ` +
        `rotateX(${tilt + py}deg) rotateY(${turn + px}deg) rotateZ(${roll}deg) translateZ(${-depth}px)`;
    };
    applyPlane(0, 0);
    for (let c = 0; c < trackRefs.current.length; c++) {
      const el = trackRefs.current[c];
      if (el) el.style.transform = `translate3d(0, ${-(offsetsRef.current[c] ?? 0)}px, 0)`;
    }
    if (reduced) return; // no drift at all

    const tick = (_time, deltaMs) => {
      if (!visibleRef.current || document.hidden) return;
      const dt = Math.min(0.05, deltaMs / 1000);

      // At most one hit-test per frame, and only when the pointer moved.
      const hit = pendingHitRef.current;
      if (hit) {
        pendingHitRef.current = null;
        const target = document.elementFromPoint(hit.x, hit.y);
        const tile = target && target.closest ? target.closest('[data-tile-id]') : null;
        if (tile && containerRef.current?.contains(tile)) {
          const id = tile.dataset.tileId;
          if (id !== activeIdRef.current) activate(id, Number(tile.dataset.col));
        }
      }

      const maxTilt = parallax * 8;
      const damp = 1 - Math.exp(-dt / 0.12);
      const pd = pointerDampedRef.current;
      pd.x += (pointerRef.current.x * maxTilt - pd.x) * damp;
      pd.y += (-pointerRef.current.y * maxTilt - pd.y) * damp;
      applyPlane(pd.x, pd.y);

      for (let c = 0; c < trackRefs.current.length; c++) {
        const meta = columnMeta[c];
        const el = trackRefs.current[c];
        if (!meta || !el) continue;
        const paused = (wallHoveredRef.current && pauseOnHover) || hoveredColRef.current === c;
        const target = paused ? 0 : baseVelocities[c];
        const ease = 1 - Math.exp(-dt / (target === 0 ? 0.16 : 0.28));
        velocitiesRef.current[c] += (target - velocitiesRef.current[c]) * ease;
        let next = (offsetsRef.current[c] ?? 0) + velocitiesRef.current[c] * dt;
        next = ((next % meta.copyHeight) + meta.copyHeight) % meta.copyHeight;
        offsetsRef.current[c] = next;
        el.style.transform = `translate3d(0, ${-next}px, 0)`;
      }
    };

    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [baseVelocities, columnMeta, pauseOnHover, parallax, reduced, tilt, turn, roll, depth, activate]);

  // Mouse only: touch gets no parallax and no hover hit-testing (taps activate via click).
  const onPointerMove = e => {
    if (e.pointerType !== 'mouse') return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    if (parallax > 0 && !reduced) {
      pointerRef.current = { x: (e.clientX - rect.left) / rect.width - 0.5, y: (e.clientY - rect.top) / rect.height - 0.5 };
    }
    pendingHitRef.current = { x: e.clientX, y: e.clientY };
  };

  const onPointerLeave = () => {
    wallHoveredRef.current = false;
    pointerRef.current = { x: 0, y: 0 };
    pendingHitRef.current = null;
    release();
  };

  const onTileClick = (id, col) => {
    if (activeIdRef.current === id) release();
    else activate(id, col);
  };

  const cssVars = useMemo(
    () => ({
      '--dw-tile-w': `${tileWidth}px`,
      '--dw-tile-h': `${tileHeight}px`,
      '--dw-gap': `${gap}px`,
      '--dw-radius': `${radius}px`,
      '--dw-perspective': `${perspective}px`,
      '--dw-lift': `${lift}px`,
      '--dw-dim': dim,
      '--dw-gray': grayscale ? 1 : 0,
      '--dw-overlay': overlayColor,
      '--dw-edge': `${Math.max(0, (1 - fade) * 100)}%`,
      ...style
    }),
    [tileWidth, tileHeight, gap, radius, perspective, lift, dim, grayscale, overlayColor, fade, style]
  );

  const visibleColumns = Math.min(columns, items.length);

  const renderTile = (entry, id, col, copyIndex) => {
    const { item } = entry;
    // Each item is exposed exactly once (first copy, spread across columns); everything else is decorative.
    const inner = col - 1; // edge columns are decorative only
    const primary = copyIndex === 0 && inner >= 0 && inner < visibleColumns && entry.index % visibleColumns === inner;
    return (
      <div
        key={id}
        className={`drift-wall__tile${activeId === id ? ' is-active' : ''}`}
        data-tile-id={id}
        data-col={col}
        role={primary ? 'button' : undefined}
        tabIndex={primary ? 0 : -1}
        aria-hidden={primary ? undefined : true}
        aria-label={primary ? [item.title, item.caption].filter(Boolean).join(', ') : undefined}
        aria-pressed={primary ? activeId === id : undefined}
        onFocus={primary ? () => activate(id, col) : undefined}
        onBlur={primary ? release : undefined}
        onClick={() => onTileClick(id, col)}
        onKeyDown={e => {
          if (e.key === 'Escape') e.currentTarget.blur();
        }}
      >
        <span className="drift-wall__inner">
          <img src={item.image} alt="" loading="lazy" decoding="async" draggable={false} width={tileWidth} height={tileHeight} />
          <span className="drift-wall__overlay" aria-hidden="true" />
          <span className="drift-wall__caption" aria-hidden="true">
            <span className="drift-wall__caption-title">{item.title}</span>
            {item.caption && <span className="drift-wall__caption-sub">{item.caption}</span>}
          </span>
        </span>
      </div>
    );
  };

  return (
    <div
      ref={containerRef}
      className={['drift-wall', live ? 'is-live' : '', reduced ? 'drift-wall--reduced' : '', className].filter(Boolean).join(' ')}
      style={cssVars}
      onPointerMove={onPointerMove}
      onPointerEnter={e => {
        if (e.pointerType === 'mouse') wallHoveredRef.current = true;
      }}
      onPointerLeave={onPointerLeave}
      role="group"
      aria-label={label}
    >
      <div ref={planeRef} className="drift-wall__plane">
        {columnItems.map((col, c) => (
          <div className="drift-wall__col" key={`col-${c}`}>
            <div className="drift-wall__track" ref={el => (trackRefs.current[c] = el)}>
              {Array.from({ length: columnMeta[c].copies }, (_, copyIndex) =>
                col.map((entry, i) => renderTile(entry, `${c}-${copyIndex}-${i}`, c, copyIndex))
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default DriftWall;
