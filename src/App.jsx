import { useEffect, useRef, useState } from 'react';

/**
 * My Future — Phase 1 browser prototype (single-file for easy learning).
 * Map size and object positions are in pixels (top-down 2D).
 */

const MAP_W = 560;
const MAP_H = 400;
const PLAYER_SIZE = 36;
const NEAR = 52;

/** How fast the player can move at full speed (pixels per second). */
const MAX_SPEED = 240;
/** How quickly movement speeds up and slows down (higher = snappier). */
const MOVE_SMOOTHING = 11;

const TREE = { x: 56, y: 88, w: 44, h: 52 };
const HOUSE = { x: 320, y: 188, w: 96, h: 72 };
const SCHOOL = { x: 168, y: 40, w: 140, h: 96 };
const SHOP = { x: 400, y: 36, w: 100, h: 88 };

function centerOf(rect) {
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export default function App() {
  const [player, setPlayer] = useState({ x: 240, y: 200 });
  const [wood, setWood] = useState(0);
  const [futurePoints, setFuturePoints] = useState(0);
  const [wallBuilt, setWallBuilt] = useState(false);
  const [message, setMessage] = useState('');

  const keysRef = useRef({});
  const mobileRef = useRef({ up: false, down: false, left: false, right: false });
  const lastActionRef = useRef(0);

  const woodRef = useRef(wood);
  const wallBuiltRef = useRef(wallBuilt);
  woodRef.current = wood;
  wallBuiltRef.current = wallBuilt;

  /** Player position for physics (floats = smoother movement). Kept in sync with interaction checks. */
  const playerPosRef = useRef({ x: 240, y: 200 });
  /** Velocity in pixels per second; smoothed so starts/stops feel soft, not jittery. */
  const velRef = useRef({ vx: 0, vy: 0 });
  const lastFrameRef = useRef(performance.now());

  /**
   * ONE interaction function for the whole game.
   * We assign it to interactRef.current every render so keyboard + mobile always call the latest logic
   * (no stale copy trapped inside useEffect).
   */
  const interactRef = useRef(() => {});

  interactRef.current = function interact() {
    const now = Date.now();
    if (now - lastActionRef.current < 350) return;

    const pos = playerPosRef.current;
    const woodNow = woodRef.current;
    const built = wallBuiltRef.current;

    const pc = {
      x: pos.x + PLAYER_SIZE / 2,
      y: pos.y + PLAYER_SIZE / 2,
    };
    const treeC = centerOf(TREE);
    const houseC = centerOf(HOUSE);
    const nearTree = distance(pc, treeC) < NEAR;
    const nearHouse = distance(pc, houseC) < NEAR;

    if (!built && nearHouse) {
      if (woodNow >= 5) {
        lastActionRef.current = now;
        setWood((w) => w - 5);
        setWallBuilt(true);
        setFuturePoints((p) => p + 10);
        setMessage('Built wall! +10 Future Points');
        return;
      }
      lastActionRef.current = now;
      setMessage('Need 5 wood to build');
      return;
    }

    if (nearTree) {
      lastActionRef.current = now;
      setWood((w) => w + 1);
      setMessage('+1 wood');
      return;
    }

    lastActionRef.current = now;
    setMessage('Move closer to the tree or house to interact.');
  };

  useEffect(() => {
    const onDown = (e) => {
      keysRef.current[e.code] = true;
      if (e.code === 'Space') {
        e.preventDefault();
        interactRef.current();
      }
    };
    const onUp = (e) => {
      keysRef.current[e.code] = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  useEffect(() => {
    let frameId;
    const loop = (now) => {
      const dt = Math.min((now - lastFrameRef.current) / 1000, 0.05);
      lastFrameRef.current = now;

      const k = keysRef.current;
      const m = mobileRef.current;
      let ix = 0;
      let iy = 0;
      if (k.ArrowLeft || k.KeyA) ix -= 1;
      if (k.ArrowRight || k.KeyD) ix += 1;
      if (k.ArrowUp || k.KeyW) iy -= 1;
      if (k.ArrowDown || k.KeyS) iy += 1;
      if (m.left) ix -= 1;
      if (m.right) ix += 1;
      if (m.up) iy -= 1;
      if (m.down) iy += 1;

      const len = Math.hypot(ix, iy);
      let targetVx = 0;
      let targetVy = 0;
      if (len > 0) {
        targetVx = (ix / len) * MAX_SPEED;
        targetVy = (iy / len) * MAX_SPEED;
      }

      const v = velRef.current;
      const t = Math.min(1, MOVE_SMOOTHING * dt);
      v.vx += (targetVx - v.vx) * t;
      v.vy += (targetVy - v.vy) * t;

      const p = playerPosRef.current;
      p.x += v.vx * dt;
      p.y += v.vy * dt;
      p.x = Math.max(0, Math.min(MAP_W - PLAYER_SIZE, p.x));
      p.y = Math.max(0, Math.min(MAP_H - PLAYER_SIZE, p.y));

      if (p.x <= 0 && v.vx < 0) v.vx = 0;
      if (p.x >= MAP_W - PLAYER_SIZE && v.vx > 0) v.vx = 0;
      if (p.y <= 0 && v.vy < 0) v.vy = 0;
      if (p.y >= MAP_H - PLAYER_SIZE && v.vy > 0) v.vy = 0;

      setPlayer({ x: p.x, y: p.y });

      frameId = requestAnimationFrame(loop);
    };
    frameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frameId);
  }, []);

  const runInteract = () => interactRef.current();

  const setMobile = (dir, isDown) => {
    mobileRef.current[dir] = isDown;
  };

  return (
    <>
      <style>{`
        * { box-sizing: border-box; }
        .mf-root {
          min-height: 100vh;
          margin: 0;
          font-family: "Comic Sans MS", "Trebuchet MS", system-ui, sans-serif;
          background: linear-gradient(180deg, #b8e994 0%, #78e08f 40%, #38ada9 100%);
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 12px 12px 120px;
          color: #2d3436;
        }
        .mf-title {
          text-align: center;
          margin: 0 0 8px;
          font-size: 1.75rem;
          text-shadow: 2px 2px 0 #fff, 3px 3px 0 rgba(0,0,0,0.08);
        }
        .mf-objective {
          margin: 0 0 10px;
          padding: 10px 16px;
          max-width: 520px;
          width: 100%;
          text-align: center;
          font-weight: bold;
          font-size: 1rem;
          background: rgba(255, 248, 220, 0.95);
          border: 3px solid #2d3436;
          border-radius: 14px;
          box-shadow: 4px 4px 0 rgba(0,0,0,0.12);
        }
        .mf-objective.done {
          opacity: 0.85;
          text-decoration: line-through;
          font-weight: 600;
        }
        .mf-sub {
          margin: 0 0 12px;
          font-size: 0.95rem;
          opacity: 0.9;
          text-align: center;
          max-width: 520px;
        }
        .mf-hud {
          display: flex;
          gap: 16px;
          flex-wrap: wrap;
          justify-content: center;
          margin-bottom: 10px;
          font-weight: bold;
          font-size: 1rem;
        }
        .mf-tag {
          background: rgba(255,255,255,0.85);
          border: 3px solid #2d3436;
          border-radius: 999px;
          padding: 6px 14px;
          box-shadow: 3px 3px 0 rgba(0,0,0,0.12);
        }
        .mf-message {
          margin: 0 0 12px;
          padding: 10px 14px;
          min-height: 2.5rem;
          max-width: ${MAP_W}px;
          width: 100%;
          text-align: center;
          font-size: 0.95rem;
          font-weight: bold;
          background: rgba(255,255,255,0.9);
          border: 3px dashed #2d3436;
          border-radius: 12px;
          box-shadow: inset 0 2px 0 rgba(255,255,255,0.5);
        }
        .mf-message:empty::before {
          content: "Your actions will appear here.";
          color: #636e72;
          font-weight: normal;
        }
        .mf-map-wrap {
          border-radius: 20px;
          border: 4px solid #2d3436;
          box-shadow: 8px 8px 0 rgba(0,0,0,0.15);
          overflow: hidden;
          touch-action: none;
        }
        .mf-map {
          position: relative;
          width: ${MAP_W}px;
          height: ${MAP_H}px;
          background:
            repeating-linear-gradient(
              90deg,
              transparent,
              transparent 18px,
              rgba(255,255,255,0.06) 18px,
              rgba(255,255,255,0.06) 20px
            ),
            repeating-linear-gradient(
              0deg,
              transparent,
              transparent 18px,
              rgba(255,255,255,0.06) 18px,
              rgba(255,255,255,0.06) 20px
            ),
            linear-gradient(145deg, #7bed9f 0%, #55efc4 50%, #26de81 100%);
        }
        .mf-object {
          position: absolute;
          border-radius: 12px;
        }
        .mf-school {
          left: ${SCHOOL.x}px;
          top: ${SCHOOL.y}px;
          width: ${SCHOOL.w}px;
          height: ${SCHOOL.h}px;
          background: linear-gradient(180deg, #ff7675 40%, #fab1a0 40%);
          border: 3px solid #2d3436;
          box-shadow: inset -6px -6px 0 rgba(0,0,0,0.08);
        }
        .mf-school::after {
          content: "School";
          position: absolute;
          bottom: 8px;
          left: 0;
          right: 0;
          text-align: center;
          font-size: 0.75rem;
          font-weight: bold;
        }
        .mf-shop {
          left: ${SHOP.x}px;
          top: ${SHOP.y}px;
          width: ${SHOP.w}px;
          height: ${SHOP.h}px;
          background: linear-gradient(180deg, #fdcb6e 35%, #ffeaa7 35%);
          border: 3px solid #2d3436;
        }
        .mf-shop::after {
          content: "Shop";
          position: absolute;
          bottom: 8px;
          left: 0;
          right: 0;
          text-align: center;
          font-size: 0.75rem;
          font-weight: bold;
        }
        .mf-tree {
          left: ${TREE.x}px;
          top: ${TREE.y}px;
          width: ${TREE.w}px;
          height: ${TREE.h}px;
          background: radial-gradient(circle at 50% 30%, #00b894 0%, #006266 100%);
          border: 3px solid #1e4633;
          border-radius: 50% 50% 40% 40%;
        }
        .mf-tree-trunk {
          position: absolute;
          left: 50%;
          bottom: -6px;
          transform: translateX(-50%);
          width: 14px;
          height: 18px;
          background: #8d5524;
          border: 2px solid #5d3a1a;
          border-radius: 4px;
        }
        .mf-house-base {
          left: ${HOUSE.x}px;
          top: ${HOUSE.y}px;
          width: ${HOUSE.w}px;
          height: ${HOUSE.h}px;
          border: 4px dashed #636e72;
          background: rgba(236, 240, 241, 0.65);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.7rem;
          font-weight: bold;
          color: #2d3436;
        }
        .mf-wall {
          position: absolute;
          left: 8px;
          right: 8px;
          top: 8px;
          height: 14px;
          background: linear-gradient(180deg, #d4a373 0%, #bc6c25 100%);
          border: 2px solid #5d4037;
          border-radius: 6px;
          box-shadow: 0 2px 0 rgba(0,0,0,0.15);
        }
        .mf-player {
          position: absolute;
          width: ${PLAYER_SIZE}px;
          height: ${PLAYER_SIZE}px;
          background: radial-gradient(circle at 35% 30%, #ffeaa7 0%, #fdcb6e 45%, #f39c12 100%);
          border: 3px solid #2d3436;
          border-radius: 50%;
          box-shadow: 3px 4px 0 rgba(0,0,0,0.12);
          z-index: 10;
          will-change: transform;
          transform: translateZ(0);
        }
        .mf-player-face {
          position: absolute;
          width: 8px;
          height: 8px;
          background: #2d3436;
          border-radius: 50%;
          top: 12px;
        }
        .mf-player-face.left { left: 8px; }
        .mf-player-face.right { right: 8px; }
        .mf-help {
          margin-top: 12px;
          font-size: 0.8rem;
          max-width: 520px;
          text-align: center;
          opacity: 0.85;
        }
        .mf-controls {
          position: fixed;
          bottom: 0;
          left: 0;
          right: 0;
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          padding: 12px 16px 16px;
          pointer-events: none;
          z-index: 100;
        }
        .mf-pad {
          pointer-events: auto;
          display: grid;
          grid-template-columns: repeat(3, 52px);
          grid-template-rows: repeat(3, 52px);
          gap: 6px;
          align-items: center;
          justify-items: center;
        }
        .mf-btn {
          width: 52px;
          height: 52px;
          border-radius: 50%;
          border: 3px solid rgba(45,52,54,0.55);
          background: rgba(255,255,255,0.35);
          color: #2d3436;
          font-size: 1.25rem;
          font-weight: bold;
          display: flex;
          align-items: center;
          justify-content: center;
          user-select: none;
          touch-action: manipulation;
          backdrop-filter: blur(4px);
        }
        .mf-btn:active {
          transform: scale(0.94);
          background: rgba(255,255,255,0.55);
        }
        .mf-btn-spacer { visibility: hidden; pointer-events: none; }
        .mf-action {
          pointer-events: auto;
          display: flex;
          flex-direction: column;
          gap: 8px;
          align-items: flex-end;
        }
        .mf-btn.big {
          width: 88px;
          height: 56px;
          border-radius: 16px;
          font-size: 0.85rem;
          padding: 4px 8px;
          text-align: center;
          line-height: 1.2;
        }
      `}</style>

      <div className="mf-root">
        <h1 className="mf-title">My Future</h1>

        <p
          className={`mf-objective${wallBuilt ? ' done' : ''}`}
          role="status"
        >
          {wallBuilt
            ? 'Goal complete: you built your first wall!'
            : 'Collect 5 wood, then build your first wall.'}
        </p>

        <p className="mf-sub">
          Top-down adventure: move, gather wood at the tree, then build the first wall on your house!
        </p>

        <div className="mf-hud">
          <span className="mf-tag">Wood: {wood}</span>
          <span className="mf-tag">Future Points: {futurePoints}</span>
          {wallBuilt && <span className="mf-tag">Wall built!</span>}
        </div>

        <div className="mf-message" role="status" aria-live="polite">
          {message}
        </div>

        <div className="mf-map-wrap">
          <div className="mf-map">
            <div className="mf-object mf-school" title="School" />
            <div className="mf-object mf-shop" title="Shop" />
            <div className="mf-object mf-tree" title="Tree">
              <div className="mf-tree-trunk" />
            </div>

            <div className="mf-object mf-house-base" title="House foundation">
              {wallBuilt && <div className="mf-wall" />}
              {!wallBuilt && <span>House foundation</span>}
            </div>

            <div
              className="mf-player"
              style={{ left: player.x, top: player.y }}
              role="img"
              aria-label="player"
            >
              <span className="mf-player-face left" />
              <span className="mf-player-face right" />
            </div>
          </div>
        </div>

        <p className="mf-help">
          Keys: WASD or arrows to move · Space to interact (same as the Interact button).
        </p>
      </div>

      <div className="mf-controls" aria-hidden="true">
        <div className="mf-pad">
          <div className="mf-btn mf-btn-spacer" />
          <button
            type="button"
            className="mf-btn"
            onPointerDown={() => setMobile('up', true)}
            onPointerUp={() => setMobile('up', false)}
            onPointerLeave={() => setMobile('up', false)}
            onPointerCancel={() => setMobile('up', false)}
          >
            ↑
          </button>
          <div className="mf-btn mf-btn-spacer" />
          <button
            type="button"
            className="mf-btn"
            onPointerDown={() => setMobile('left', true)}
            onPointerUp={() => setMobile('left', false)}
            onPointerLeave={() => setMobile('left', false)}
            onPointerCancel={() => setMobile('left', false)}
          >
            ←
          </button>
          <div className="mf-btn mf-btn-spacer" />
          <button
            type="button"
            className="mf-btn"
            onPointerDown={() => setMobile('right', true)}
            onPointerUp={() => setMobile('right', false)}
            onPointerLeave={() => setMobile('right', false)}
            onPointerCancel={() => setMobile('right', false)}
          >
            →
          </button>
          <div className="mf-btn mf-btn-spacer" />
          <button
            type="button"
            className="mf-btn"
            onPointerDown={() => setMobile('down', true)}
            onPointerUp={() => setMobile('down', false)}
            onPointerLeave={() => setMobile('down', false)}
            onPointerCancel={() => setMobile('down', false)}
          >
            ↓
          </button>
          <div className="mf-btn mf-btn-spacer" />
        </div>

        <div className="mf-action">
          <button type="button" className="mf-btn big" onClick={runInteract}>
            Interact
            <br />
            <small>(Space)</small>
          </button>
        </div>
      </div>
    </>
  );
}
