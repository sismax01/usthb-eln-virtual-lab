import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const NO_RAYCAST = () => null;

// Shared geometries/materials for zero-allocation rendering (1 InstancedMesh draw call!)
const BEAD_GEO = new THREE.ConeGeometry(0.0038, 0.0105, 6);
// Rotate cone so its tip points along +Z by default (matches lookAt/direction easily)
BEAD_GEO.rotateX(Math.PI / 2);

const BLOCKED_RING_GEO = new THREE.RingGeometry(0.0075, 0.0115, 18);
const BLOCKED_RING_MAT = new THREE.MeshBasicMaterial({
  color: '#ef4444',
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.92,
  depthWrite: false,
});

const COLOR_FEED = new THREE.Color('#facc15'); // Gold: +12V / IB feed
const COLOR_DC = new THREE.Color('#34d399');   // Emerald: rectified DC / IC
const COLOR_AC = new THREE.Color('#fb923c');   // Orange: 24V~ AC input
const COLOR_SIG = new THREE.Color('#c084fc');  // Violet: AC amplifier signal
const COLOR_GND = new THREE.Color('#38bdf8');  // Cyan: GND / return path

function segLength(a, b) {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function buildFlowPaths(boardType, jumpers = {}, montageId = '') {
  const j = (id) => Boolean(jumpers[id]);
  const paths = [];   // { pts: [[x,z],...], color, ac?: bool, speed?: number, scale?: number }
  const blocked = []; // [[x,z], ...] open jumpers blocking an energized branch

  if (boardType === 'mcm1') {
    const isCircuitsII = montageId === 'tp1_superposition';
    const showC2 = isCircuitsII || j('J30') || j('J31') || j('J32') || j('J34') || j('J36');
    const showC3 = !isCircuitsII || j('J38') || j('J40') || j('J41');

    if (showC2) {
      // +12V -> 41 -> J30 -> RV5 -> 43 -> GND
      paths.push({ pts: [[-0.212, 0.018], [-0.212, 0.044]], color: COLOR_FEED });
      if (j('J30')) {
        paths.push({ pts: [[-0.212, 0.044], [-0.212, 0.122]], color: COLOR_FEED });
        paths.push({ pts: [[-0.212, 0.122], [-0.212, 0.144], [-0.155, 0.144]], color: COLOR_GND });
        paths.push({ pts: [[-0.200, 0.096], [-0.172, 0.096], [-0.172, 0.068], [-0.145, 0.068]], color: COLOR_FEED });
        if (j('J32')) {
          paths.push({ pts: [[-0.145, 0.068], [-0.118, 0.068], [-0.118, 0.018]], color: COLOR_FEED });
        } else {
          blocked.push([-0.145, 0.068]);
        }
      } else if (isCircuitsII && !j('J31')) {
        blocked.push([-0.212, 0.044]);
      }

      // +12V -> J31 -> 45
      if (j('J31')) {
        paths.push({ pts: [[-0.156, 0.018], [-0.156, 0.048], [-0.118, 0.048], [-0.118, 0.018]], color: COLOR_FEED });
      } else if (isCircuitsII && !j('J30')) {
        blocked.push([-0.156, 0.034]);
      }

      const feed45 = j('J31') || (j('J30') && j('J32'));
      if (feed45) {
        if (j('J33')) {
          paths.push({ pts: [[-0.118, 0.018], [-0.118, 0.046], [-0.070, 0.046], [-0.070, 0.018]], color: COLOR_FEED });
        } else {
          paths.push({ pts: [[-0.118, 0.018], [-0.070, 0.018]], color: COLOR_FEED });
        }
        paths.push({ pts: [[-0.070, 0.018], [0.008, 0.018]], color: COLOR_FEED });

        let hasLoad = false;
        if (j('J34')) {
          hasLoad = true;
          paths.push({ pts: [[-0.034, 0.018], [-0.034, 0.112]], color: COLOR_FEED });
        } else {
          blocked.push([-0.034, 0.034]);
        }
        if (j('J36')) {
          hasLoad = true;
          paths.push({ pts: [[0.008, 0.018], [0.008, 0.112]], color: COLOR_FEED });
        }
        if (hasLoad) {
          paths.push({ pts: [[0.008, 0.112], [-0.014, 0.112], [-0.014, 0.144]], color: COLOR_GND });
          if (j('J37')) {
            paths.push({ pts: [[0.008, 0.112], [0.016, 0.112], [0.016, 0.144]], color: COLOR_GND });
          }
          paths.push({ pts: [[0.016, 0.144], [-0.155, 0.144]], color: COLOR_GND });
        }
      }
    }

    if (showC3) {
      // Circuits III: +12V -> J38 -> R23-51-R24 & R19-R20-R21-J40 -> 52-(A)-53 -> R22 -> 55 GND
      if (j('J38')) {
        // Upper R23 -> 51 -> R24 -> GND
        paths.push({ pts: [[0.078, 0.018], [0.148, 0.018]], color: COLOR_FEED });
        paths.push({ pts: [[0.148, 0.018], [0.200, 0.018]], color: COLOR_GND });
        // Main R19 -> node (0.120, 0.052) -> R20 -> GND
        paths.push({ pts: [[0.078, 0.018], [0.078, 0.052], [0.120, 0.052]], color: COLOR_FEED });
        paths.push({ pts: [[0.120, 0.052], [0.120, 0.148]], color: COLOR_GND });
        // R21 -> J40
        paths.push({ pts: [[0.120, 0.052], [0.156, 0.052], [0.156, 0.038], [0.174, 0.038]], color: COLOR_FEED });

        if (j('J40')) {
          paths.push({ pts: [[0.174, 0.038], [0.174, 0.064]], color: COLOR_FEED });
        } else if (!j('J41')) {
          blocked.push([0.174, 0.038]);
        }

        if (j('J41')) {
          paths.push({ pts: [[0.148, 0.018], [0.148, 0.026], [0.236, 0.026], [0.236, 0.037], [0.200, 0.037], [0.200, 0.064], [0.174, 0.064]], color: COLOR_FEED });
        }

        if (j('J40') || j('J41')) {
          // 52 -> (A) or J42 -> 53
          if (j('J42')) {
            paths.push({ pts: [[0.174, 0.064], [0.146, 0.064], [0.146, 0.104], [0.174, 0.104]], color: COLOR_FEED });
          } else {
            paths.push({ pts: [[0.174, 0.064], [0.174, 0.104]], color: COLOR_FEED });
          }
          // 53 -> R22 (or J43) -> 55 GND
          if (j('J43')) {
            paths.push({ pts: [[0.174, 0.104], [0.206, 0.104], [0.206, 0.148], [0.120, 0.148]], color: COLOR_GND });
          } else {
            paths.push({ pts: [[0.174, 0.104], [0.174, 0.148], [0.120, 0.148]], color: COLOR_GND });
          }
        }
      } else {
        blocked.push([0.078, 0.018]);
      }
    }
  } else if (boardType === 'mcm3') {
    const isZener = montageId === 'tp2_zener_xy';
    if (isZener) {
      // CCI: 1 -> (A)/J7 -> 2 -> Z1/J12 -> bottom rail -> 4
      paths.push({ pts: [[-0.268, -0.074], [-0.236, -0.074]], color: COLOR_AC, ac: true });
      if (j('J7')) {
        paths.push({ pts: [[-0.236, -0.074], [-0.236, -0.046], [-0.194, -0.046], [-0.194, -0.074]], color: COLOR_AC, ac: true });
      } else {
        paths.push({ pts: [[-0.236, -0.074], [-0.194, -0.074]], color: COLOR_AC, ac: true });
      }
      paths.push({ pts: [[-0.194, -0.074], [-0.124, -0.074]], color: COLOR_AC, ac: true });
      if (j('J12')) {
        paths.push({ pts: [[-0.124, -0.074], [-0.124, 0.058]], color: COLOR_DC, ac: true });
        paths.push({ pts: [[-0.124, 0.058], [-0.236, 0.058]], color: COLOR_GND, ac: true });
      } else {
        blocked.push([-0.124, -0.046]);
      }
    } else {
      // CCII: Rectifiers, Filtering & Loads
      // AC1 & AC2 inputs (bidirectional orange)
      paths.push({ pts: [[-0.044, -0.024], [-0.014, -0.024]], color: COLOR_AC, ac: true });
      paths.push({ pts: [[-0.044, 0.014], [0.050, 0.014]], color: COLOR_AC, ac: true });

      const hasTopDiode = j('J14') || j('J16') || j('J18');
      if (j('J14')) {
        paths.push({ pts: [[-0.014, -0.024], [-0.014, -0.074]], color: COLOR_DC });
      }
      if (j('J16')) {
        paths.push({ pts: [[0.018, 0.014], [0.018, -0.074]], color: COLOR_DC });
      }
      if (j('J18')) {
        paths.push({ pts: [[0.050, 0.014], [0.050, -0.074]], color: COLOR_DC });
      }
      if (!hasTopDiode) {
        blocked.push([-0.014, -0.074]);
      }

      if (hasTopDiode) {
        const startX = j('J14') ? -0.014 : j('J16') ? 0.018 : 0.050;
        // Top rectified DC rail up to L/J24
        paths.push({ pts: [[startX, -0.074], [0.114, -0.074]], color: COLOR_DC });
        if (j('J24')) {
          paths.push({ pts: [[0.114, -0.074], [0.114, -0.046], [0.146, -0.046], [0.146, -0.074]], color: COLOR_DC });
        } else {
          paths.push({ pts: [[0.114, -0.074], [0.146, -0.074]], color: COLOR_DC });
        }
        paths.push({ pts: [[0.146, -0.074], [0.168, -0.074]], color: COLOR_DC });

        // Filter capacitor charging branches
        if (j('J21') && j('J22')) {
          paths.push({ pts: [[0.082, -0.074], [0.082, 0.058]], color: COLOR_DC, speed: 0.65 });
        }
        if (j('J23') && j('J26')) {
          paths.push({ pts: [[0.114, -0.074], [0.114, 0.058]], color: COLOR_DC, speed: 0.65 });
        }
        if (j('J25')) {
          paths.push({ pts: [[0.146, -0.074], [0.146, 0.058]], color: COLOR_DC, speed: 0.65 });
        }

        // 7 -> (A) / J28 -> 8 -> Loads
        if (j('J28')) {
          paths.push({ pts: [[0.168, -0.074], [0.168, -0.046], [0.208, -0.046], [0.208, -0.074]], color: COLOR_DC });
        } else {
          paths.push({ pts: [[0.168, -0.074], [0.208, -0.074]], color: COLOR_DC });
        }

        const hasLoad = j('J29') || j('J30') || j('J31');
        if (j('J29')) {
          paths.push({ pts: [[0.208, -0.074], [0.214, -0.074], [0.214, 0.058]], color: COLOR_DC });
        }
        if (j('J30')) {
          paths.push({ pts: [[0.208, -0.074], [0.240, -0.074], [0.240, 0.058]], color: COLOR_DC });
        }
        if (j('J31')) {
          paths.push({ pts: [[0.208, -0.074], [0.266, -0.074], [0.266, 0.058]], color: COLOR_DC });
        }
        if (!hasLoad) {
          blocked.push([0.214, -0.058]);
        }

        // Bottom return bus (Cyan)
        if (hasLoad) {
          const maxRx = j('J31') ? 0.266 : j('J30') ? 0.240 : 0.214;
          const hasReturn = j('J20') || j('J15') || j('J17') || j('J19') || j('J27');
          if (j('J20') && j('J27')) {
            paths.push({ pts: [[maxRx, 0.058], [0.130, 0.058], [0.130, 0.014], [0.050, 0.014]], color: COLOR_GND });
          } else if (j('J20')) {
            paths.push({ pts: [[maxRx, 0.058], [0.130, 0.058], [0.130, 0.014], [0.050, 0.014]], color: COLOR_GND });
          }
          if (j('J15')) {
            paths.push({ pts: [[maxRx, 0.058], [-0.014, 0.058], [-0.014, -0.024]], color: COLOR_GND });
          }
          if (j('J17')) {
            paths.push({ pts: [[maxRx, 0.058], [0.018, 0.058], [0.018, 0.014]], color: COLOR_GND });
          }
          if (!hasReturn) {
            blocked.push([0.050, 0.014]);
          }
        }
      }
    }
  } else if (boardType === 'platine') {
    const isAmp = montageId === 'tp3_amplificateur_ec';

    // 1. Base current IB (Gold, slower/smaller to show uA vs mA)
    if (isAmp) {
      paths.push({ pts: [[0.184, -0.104], [-0.094, -0.104], [-0.094, 0.012]], color: COLOR_FEED, speed: 0.65, scale: 0.85 });
      paths.push({ pts: [[-0.094, 0.012], [-0.094, 0.114]], color: COLOR_GND, speed: 0.65, scale: 0.85 });
      paths.push({ pts: [[-0.054, 0.012], [0.008, 0.012], [0.036, 0.012]], color: COLOR_FEED, speed: 0.65, scale: 0.85 });
    } else {
      paths.push({ pts: [[-0.148, -0.104], [-0.148, -0.040]], color: COLOR_FEED, speed: 0.65, scale: 0.85 });
      paths.push({ pts: [[-0.054, 0.012], [0.008, 0.012], [0.036, 0.012]], color: COLOR_FEED, speed: 0.65, scale: 0.85 });
    }

    // 2. Collector-Emitter current IC (Emerald, brighter/faster ~100x IB!)
    paths.push({ pts: [[0.184, -0.104], [0.018, -0.104], [0.018, -0.046]], color: COLOR_DC, speed: 1.35, scale: 1.15 });
    paths.push({ pts: [[0.046, -0.012], [0.042, 0.012], [0.046, 0.038]], color: COLOR_DC, speed: 1.35, scale: 1.15 });
    paths.push({ pts: [[0.076, 0.062], [0.076, 0.114], [0.184, 0.114]], color: COLOR_GND, speed: 1.2 });
    paths.push({ pts: [[0.076, 0.114], [-0.094, 0.114]], color: COLOR_GND, speed: 0.9 });

    // 3. AC Signal path (Violet bidirectional, TP3 Amplificateur EC only)
    if (isAmp) {
      paths.push({ pts: [[-0.148, 0.012], [-0.094, 0.012]], color: COLOR_SIG, ac: true, speed: 1.25 });
      paths.push({ pts: [[0.108, -0.004], [0.184, -0.004]], color: COLOR_SIG, ac: true, speed: 1.35, scale: 1.15 });
      paths.push({ pts: [[0.184, 0.062], [0.184, 0.114]], color: COLOR_SIG, ac: true, speed: 1.2 });
    }
  }

  return { paths, blocked };
}

/**
 * Lightweight, 1-draw-call WebGL Current Flow overlay for USTHB motherboards.
 * - Mounted ONLY when showCurrentFlow is ON (0 cost when OFF).
 * - raycast={NO_RAYCAST} so it never blocks terminals or jumpers.
 * - Capped at ~30 FPS when powerOn=true; static preview (0 invalidate) when powerOn=false.
 */
function BoardCurrentFlow({
  boardType,
  y = 0.0252,
  jumpers = {},
  powerOn = false,
  montageId = '',
}) {
  const { invalidate } = useThree();
  const instRef = useRef(null);
  const phaseRef = useRef(0);
  const accRef = useRef(0);

  const { paths, blocked } = useMemo(
    () => buildFlowPaths(boardType, jumpers, montageId),
    [boardType, jumpers, montageId]
  );

  // Build static glowing trace line geometry + precomputed bead descriptors
  const { lineGeo, beads } = useMemo(() => {
    const positions = [];
    const colors = [];
    const beadList = [];
    const spacing = 0.042;

    for (const path of paths) {
      const { pts, color, ac = false, speed = 1.0, scale = 1.0 } = path;
      // Compute total length of this polyline
      const segs = [];
      let totalLen = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const len = segLength(a, b);
        if (len < 0.0005) continue;
        positions.push(a[0], y, a[1], b[0], y, b[1]);
        colors.push(color.r, color.g, color.b, color.r, color.g, color.b);
        segs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], len, start: totalLen });
        totalLen += len;
      }
      if (totalLen < 0.005) continue;
      const count = Math.max(1, Math.min(8, Math.round(totalLen / spacing)));
      for (let k = 0; k < count; k++) {
        beadList.push({
          segs,
          totalLen,
          offset: k / count,
          color,
          ac,
          speed,
          scale,
        });
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return { lineGeo: geo, beads: beadList };
  }, [paths, y]);

  useEffect(() => () => lineGeo.dispose(), [lineGeo]);

  // Reusable scratch objects (0 GC churn per frame)
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Helper to write all bead transforms into the single InstancedMesh
  const updateBeads = (phase) => {
    const mesh = instRef.current;
    if (!mesh || beads.length === 0) return;

    for (let i = 0; i < beads.length; i++) {
      const b = beads[i];
      let t;
      let dirSign = 1;
      if (b.ac) {
        // Bidirectional smooth oscillation for AC paths
        const wave = Math.sin((phase * b.speed + b.offset) * Math.PI * 2);
        dirSign = Math.cos((phase * b.speed + b.offset) * Math.PI * 2) >= 0 ? 1 : -1;
        t = (b.offset + 0.16 * wave + 1) % 1;
      } else {
        t = (b.offset + phase * b.speed) % 1;
      }

      const dist = t * b.totalLen;
      let seg = b.segs[b.segs.length - 1];
      for (let s = 0; s < b.segs.length; s++) {
        if (dist <= b.segs[s].start + b.segs[s].len) {
          seg = b.segs[s];
          break;
        }
      }
      const localT = seg.len > 0 ? Math.max(0, Math.min(1, (dist - seg.start) / seg.len)) : 0;
      const x = seg.ax + (seg.bx - seg.ax) * localT;
      const z = seg.az + (seg.bz - seg.az) * localT;
      const dx = (seg.bx - seg.ax) * dirSign;
      const dz = (seg.bz - seg.az) * dirSign;
      const yaw = Math.atan2(dx, dz);

      dummy.position.set(x, y + 0.0018, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(b.scale * (powerOn ? 1.0 : 0.78));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, b.color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  // Paint initial positions immediately on mount / jumper change
  useEffect(() => {
    updateBeads(phaseRef.current);
    invalidate();
  }, [beads, powerOn, invalidate]);

  useFrame((_, delta) => {
    if (!powerOn || beads.length === 0) return;
    accRef.current += Math.min(delta, 0.05);
    if (accRef.current < 0.033) return; // Cap at ~30 FPS for GPU-cool battery life
    phaseRef.current = (phaseRef.current + accRef.current * 0.42) % 1000;
    accRef.current = 0;
    updateBeads(phaseRef.current);
    invalidate();
  });

  return (
    <group>
      {/* Glowing active trace highlight lines */}
      <lineSegments geometry={lineGeo} raycast={NO_RAYCAST}>
        <lineBasicMaterial
          vertexColors
          transparent
          opacity={powerOn ? 0.92 : 0.45}
          depthWrite={false}
        />
      </lineSegments>

      {/* Single InstancedMesh for ALL flowing directional current beads */}
      {beads.length > 0 && (
        <instancedMesh
          key={beads.length}
          ref={instRef}
          args={[BEAD_GEO, null, beads.length]}
          raycast={NO_RAYCAST}
        >
          <meshBasicMaterial
            color="#ffffff"
            transparent
            opacity={powerOn ? 0.96 : 0.55}
            depthWrite={false}
          />
        </instancedMesh>
      )}

      {/* Blocked open-jumper indicators */}
      {blocked.map(([bx, bz], idx) => (
        <mesh
          key={`blk-${idx}`}
          position={[bx, y + 0.0022, bz]}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={BLOCKED_RING_GEO}
          material={BLOCKED_RING_MAT}
          raycast={NO_RAYCAST}
        />
      ))}
    </group>
  );
}

export default React.memo(BoardCurrentFlow);
