import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import LabScene from './models/LabScene.jsx';
import { describeCurrentFlow } from './models/BoardCurrentFlow.jsx';
import TopBar from './ui/TopBar.jsx';
import BottomToolDock, { WIRE_COLORS } from './ui/BottomToolDock.jsx';
import ControlSidebar from './ui/ControlSidebar.jsx';
import SandboxSidebar from './ui/SandboxSidebar.jsx';
import EntrySelector from './ui/EntrySelector.jsx';
import VerificationOverlay from './ui/VerificationOverlay.jsx';
import MeterZoomHUD from './ui/MeterZoomHUD.jsx';
import ColorCodeModal from './ui/ColorCodeModal.jsx';
import ScopeZoomHUD from './ui/ScopeZoomHUD.jsx';
import MobileNavPad from './ui/MobileNavPad.jsx';

import {
  INSTRUMENT_LIST,
  getCatalogSpec,
  getJumperWorldPosition,
  getTerminalPolarity,
  getTerminalWorldPosition,
} from './montages/instrumentCatalog.js';
import { MONTAGES_BY_ID } from './montages/montagesRegistry.js';
import { validateMontage } from './engine/netlistValidator.js';
import {
  buildMeterStatus,
  getMeterDefaultManualCalibre,
  solveMontageCircuit,
} from './engine/circuitSolver.js';

const CYCLE_COLORS = WIRE_COLORS.filter((c) => c.id !== 'black');
const ANALOG_METER_BASES = ['voltmeter', 'multimeter_phywe_v', 'multimeter_phywe_a', 'galvano_jinling'];

/**
 * Dynamic footprint-aware row packing for Sandbox Showcase & Reset Positions.
 * Guarantees zero AABB overlaps and stays within bench bounds [-0.84..0.84, -0.31..0.42].
 */
class SceneErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Erreur WebGL / 3D' };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-slate-950 p-6 text-slate-100">
          <div className="max-w-md rounded-2xl border border-rose-500/40 bg-slate-900 p-5 text-center shadow-2xl space-y-3">
            <h2 className="text-base font-bold text-rose-300">Erreur d&apos;affichage 3D</h2>
            <p className="text-xs text-slate-300">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              Recharger le laboratoire
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function buildShowcaseLayout(ids = INSTRUMENT_LIST.map((item) => item.id)) {
  const positions = {};
  const minX = -0.88;
  const maxX = 0.88;
  const minZ = -0.335;
  const maxZ = 0.445;
  const maxRowWidth = maxX - minX;
  const gapX = 0.012;
  const baseGapZ = 0.016;

  // Sort tallest/deepest instruments to the back row so front rows stay compact and unobstructed
  const items = ids
    .map((id) => {
      const spec = getCatalogSpec(id);
      return {
        id,
        w: spec?.footprint?.width ?? 0.2,
        d: spec?.footprint?.depth ?? 0.2,
      };
    })
    .sort((a, b) => b.d - a.d || b.w - a.w);

  const rows = [];
  let currentRow = [];
  let currentW = 0;

  for (const item of items) {
    const nextW = currentRow.length === 0 ? item.w : currentW + gapX + item.w;
    if (currentRow.length > 0 && nextW > maxRowWidth) {
      rows.push(currentRow);
      currentRow = [item];
      currentW = item.w;
    } else {
      currentRow.push(item);
      currentW = nextW;
    }
  }
  if (currentRow.length > 0) rows.push(currentRow);

  const rowDepths = rows.map((r) => Math.max(...r.map((item) => item.d)));
  const sumDepths = rowDepths.reduce((acc, d) => acc + d, 0);
  const availDepth = maxZ - minZ;
  const gapZ =
    rows.length > 1
      ? Math.max(0.012, Math.min(baseGapZ, (availDepth - sumDepths) / (rows.length - 1)))
      : 0;
  const totalDepth = sumDepths + Math.max(0, rows.length - 1) * gapZ;
  let cursorZ = (minZ + maxZ) / 2 - totalDepth / 2;

  rows.forEach((row, rIdx) => {
    const rowD = rowDepths[rIdx];
    const rowW = row.reduce((acc, item) => acc + item.w, 0) + Math.max(0, row.length - 1) * gapX;
    let cursorX = -rowW / 2;
    const zCenter = cursorZ + rowD / 2;
    row.forEach((item) => {
      const xCenter = cursorX + item.w / 2;
      positions[item.id] = [Number(xCenter.toFixed(3)), 0, Number(zCenter.toFixed(3))];
      cursorX += item.w + gapX;
    });
    cursorZ += rowD + gapZ;
  });

  return { ids, positions };
}

function buildDefaultManualCalibresForMontage(montage, variant) {
  const next = {};
  const insts = montage.getInstruments(variant) || [];
  for (const id of insts) {
    const base = id.split('#')[0];
    if (ANALOG_METER_BASES.includes(base)) {
      next[id] = getMeterDefaultManualCalibre(base);
    }
  }
  return next;
}

export default function App() {
  const [showEntrySelector, setShowEntrySelector] = useState(true);
  const [hasPickedOnce, setHasPickedOnce] = useState(false);
  const [activeTab, setActiveTab] = useState('trainer');
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 900 : true
  );
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 900 : true
  );

  const [montageId, setMontageId] = useState('tp1_loi_ohm');
  const [variant, setVariant] = useState('default');
  const montage = MONTAGES_BY_ID[montageId] || MONTAGES_BY_ID.tp1_loi_ohm;

  const [cameraMode, setCameraMode] = useState('orbit');
  const [cameraFocus, setCameraFocus] = useState('center');
  const [interactionMode, setInteractionMode] = useState('wire');
  const [activeWireColor, setActiveWireColor] = useState(WIRE_COLORS[0].hex);
  const [userPickedColor, setUserPickedColor] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [showCurrentFlow, setShowCurrentFlow] = useState(false);
  const [showNavPad, setShowNavPad] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 900 : false
  );
  const [cameraResetNonce, setCameraResetNonce] = useState(0);
  const navVelocityRef = useRef({ vx: 0, vz: 0, vZoom: 0 });
  const wakeNavRef = useRef(null);

  const [trainerPositions, setTrainerPositions] = useState(() =>
    MONTAGES_BY_ID.tp1_loi_ohm.getDefaultPositions('default')
  );
  const [trainerWires, setTrainerWires] = useState([]);
  const [jumpers, setJumpers] = useState({});
  const [sandboxJumpers, setSandboxJumpers] = useState({});
  const [sandboxPowerOn, setSandboxPowerOn] = useState(false);
  const [sandboxCustomCalibres, setSandboxCustomCalibres] = useState({});
  const [sourceVoltage, setSourceVoltage] = useState(12);
  const [powerOn, setPowerOn] = useState(false);
  const [practiceMode, setPracticeMode] = useState(false);
  const [strictColors, setStrictColors] = useState(false);
  const [decadeR4, setDecadeR4] = useState(2);
  const [decadeR3, setDecadeR3] = useState(8);
  const [theveninOpenCircuit, setTheveninOpenCircuit] = useState(false);
  const [baseCurrentUa, setBaseCurrentUa] = useState(30);
  const [gbfAmplitudeMv, setGbfAmplitudeMv] = useState(20);
  const [showColorCodeModal, setShowColorCodeModal] = useState(false);
  const [ch2Invert, setCh2Invert] = useState(false);
  const [scopeSettings, setScopeSettings] = useState({
    ch1Vdiv: 10,
    ch2Vdiv: 10,
    secDiv: 0.005,
    forceXY: false,
    ch1Coupling: 'DC',
    ch2Coupling: 'DC',
  });
  const [manualCalibre, setManualCalibre] = useState(false);
  const [customCalibres, setCustomCalibres] = useState({});
  const [focusedMeterId, setFocusedMeterId] = useState(null);
  const [verificationResult, setVerificationResult] = useState(null);

  const [sandboxIds, setSandboxIds] = useState(() => [
    'alim_ps1_psu',
    'module_mcm1',
    'oscillo_caltek',
    'voltmeter',
    'decade_psy_r4',
  ]);
  const [sandboxPositions, setSandboxPositions] = useState(() => ({
    alim_ps1_psu: [-0.46, 0, -0.16],
    module_mcm1: [-0.04, 0, 0.14],
    oscillo_caltek: [0.46, 0, -0.14],
    voltmeter: [0.46, 0, 0.18],
    decade_psy_r4: [-0.50, 0, 0.16],
  }));
  const [sandboxWires, setSandboxWires] = useState([]);
  const spawnCounterRef = useRef(2);
  const colorIdxRef = useRef(0);

  const [selectedTerminal, setSelectedTerminal] = useState(null);
  const [hoveredWireId, setHoveredWireId] = useState(null);
  const [highlightedTerminals, setHighlightedTerminals] = useState([]);
  const [highlightedJumper, setHighlightedJumper] = useState(null);
  const [activeFocusStepId, setActiveFocusStepId] = useState(null);
  const [panTargetPoint, setPanTargetPoint] = useState(null);

  // Track desktop vs mobile breakpoint cleanly
  useEffect(() => {
    const onResize = () => {
      const wide = window.innerWidth >= 900;
      setIsDesktop(wide);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Layered Escape key handling: closes top-most modal/overlay first
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (showEntrySelector) {
        if (hasPickedOnce) setShowEntrySelector(false);
        return;
      }
      if (showColorCodeModal) {
        setShowColorCodeModal(false);
        return;
      }
      if (sidebarOpen && !isDesktop) {
        setSidebarOpen(false);
        return;
      }
      if (verificationResult) {
        setVerificationResult(null);
        return;
      }
      if (selectedTerminal) {
        setSelectedTerminal(null);
        return;
      }
      if (hoveredWireId) {
        setHoveredWireId(null);
        return;
      }
      if (activeFocusStepId || highlightedTerminals.length > 0 || highlightedJumper) {
        setActiveFocusStepId(null);
        setHighlightedTerminals([]);
        setHighlightedJumper(null);
        return;
      }
      if (focusedMeterId) {
        setPanTargetPoint(null);
        setFocusedMeterId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showEntrySelector, hasPickedOnce, showColorCodeModal, sidebarOpen, isDesktop, verificationResult, selectedTerminal, hoveredWireId, activeFocusStepId, highlightedTerminals.length, highlightedJumper, focusedMeterId]);

  // Dismiss stale verification & highlights on montage / variant / tab change
  useEffect(() => {
    setVerificationResult(null);
    setHoveredWireId(null);
    setHighlightedTerminals([]);
    setHighlightedJumper(null);
    setActiveFocusStepId(null);
    setPanTargetPoint(null);
  }, [montageId, variant, activeTab]);

  const loadMontage = useCallback(
    (nextId, nextVar = null) => {
      const nextM = MONTAGES_BY_ID[nextId] || MONTAGES_BY_ID.tp1_loi_ohm;
      const resolvedVar = nextVar || nextM.defaultVariant || 'default';
      setMontageId(nextM.id);
      setVariant(resolvedVar);
      setTrainerPositions(nextM.getDefaultPositions(resolvedVar));
      setTrainerWires([]);
      setJumpers({});
      setSourceVoltage(nextM.targetVoltage || 12);
      // In Mode Examen, start TP1 Thévenin decade boxes away from exact 2.8 kΩ (1.0 kΩ)
      if (nextM.id === 'tp1_thevenin' && practiceMode) {
        setDecadeR4(1);
        setDecadeR3(0);
      } else {
        setDecadeR4(2);
        setDecadeR3(8);
      }
      setTheveninOpenCircuit(false);
      setBaseCurrentUa(45);
      setGbfAmplitudeMv(20);
      setCh2Invert(nextM.id === 'tp2_zener_xy');
      if (nextM.id === 'tp2_zener_xy') {
        setScopeSettings({
          ch1Vdiv: 2,
          ch2Vdiv: 5,
          secDiv: 0.005,
          forceXY: true,
          ch1Coupling: 'DC',
          ch2Coupling: 'DC',
        });
      } else if (nextM.id === 'tp2_mono_alternance' || nextM.id === 'tp2_pont_graetz') {
        setScopeSettings({
          ch1Vdiv: 5,
          ch2Vdiv: 5,
          secDiv: 0.005,
          forceXY: false,
          ch1Coupling: 'DC',
          ch2Coupling: 'DC',
        });
      } else if (nextM.id === 'tp3_amplificateur_ec') {
        setScopeSettings({
          ch1Vdiv: 0.02,
          ch2Vdiv: resolvedVar === 'sans_CE' ? 0.1 : 2,
          secDiv: 0.0002,
          forceXY: false,
          ch1Coupling: 'AC',
          ch2Coupling: 'AC',
        });
      } else {
        setScopeSettings({
          ch1Vdiv: 10,
          ch2Vdiv: 10,
          secDiv: 0.005,
          forceXY: false,
          ch1Coupling: 'DC',
          ch2Coupling: 'DC',
        });
      }
      setPowerOn(false);
      setSelectedTerminal(null);
      setHoveredWireId(null);
      setHighlightedTerminals([]);
      setHighlightedJumper(null);
      setVerificationResult(null);
      setFocusedMeterId(null);
      setShowColorCodeModal(false);
      setCustomCalibres(manualCalibre || practiceMode ? buildDefaultManualCalibresForMontage(nextM, resolvedVar) : {});
      setCameraFocus('center');
      setActiveTab('trainer');
      setShowEntrySelector(false);
      setHasPickedOnce(true);
    },
    [manualCalibre, practiceMode]
  );

  const handleChangeVariant = useCallback(
    (nextVar) => {
      setVariant(nextVar);
      setSelectedTerminal(null);
      setFocusedMeterId(null);
      setShowColorCodeModal(false);
      setHighlightedTerminals([]);
      setHighlightedJumper(null);
      if (montage.id === 'tp3_amplificateur_ec') {
        if (nextVar === 'sans_CE') {
          if (!practiceMode) {
            setTrainerWires((prev) =>
              prev.filter(
                (w) =>
                  !(
                    ((w.from === 'platine_transistor:RE_TOP' || w.from === 'platine_transistor:E') &&
                      w.to === 'platine_transistor:CE_TOP') ||
                    (w.from === 'platine_transistor:CE_TOP' &&
                      (w.to === 'platine_transistor:RE_TOP' || w.to === 'platine_transistor:E'))
                  )
              )
            );
          }
          setScopeSettings((s) => ({ ...s, ch2Vdiv: 0.1 }));
        } else {
          setScopeSettings((s) => ({ ...s, ch2Vdiv: 2 }));
        }
      }
      setJumpers((prev) => {
        const next = { ...prev };
        if (montage.id === 'tp2_mono_alternance' || montage.id === 'tp2_pont_graetz') {
          for (const k of ['C1', 'C2', 'C3', 'C4', 'C5']) {
            delete next[`module_mcm3:${k}`];
          }
          if (!practiceMode) {
            if (nextVar !== 'sans_filtre') next[`module_mcm3:${nextVar}`] = true;
            if (montage.id === 'tp2_pont_graetz' || montage.id === 'tp2_mono_alternance') {
              if (nextVar === 'C1' || nextVar === 'C3') next['module_mcm3:J27'] = true;
              else delete next['module_mcm3:J27'];
            }
          }
        }
        return next;
      });
    },
    [montage.id, practiceMode]
  );

  const handleOpenSandbox = useCallback(() => {
    setActiveTab('sandbox');
    setShowEntrySelector(false);
    setHasPickedOnce(true);
    setSelectedTerminal(null);
    setHighlightedTerminals([]);
    setHighlightedJumper(null);
    setVerificationResult(null);
    setFocusedMeterId(null);
  }, []);

  const activeInstrumentIds =
    activeTab === 'trainer' ? montage.getInstruments(variant) : sandboxIds;
  const activePositions = activeTab === 'trainer' ? trainerPositions : sandboxPositions;
  const activeWires = activeTab === 'trainer' ? trainerWires : sandboxWires;
  const setActiveWires = activeTab === 'trainer' ? setTrainerWires : setSandboxWires;
  const activeJumpers = activeTab === 'trainer' ? jumpers : sandboxJumpers;

  const handleChangeInteractionMode = useCallback((mode) => {
    setInteractionMode(mode);
    if (mode !== 'wire') setSelectedTerminal(null);
  }, []);

  const handleMoveInstrument = useCallback(
    (id, nextPos) => {
      if (activeTab === 'trainer') {
        setTrainerPositions((prev) => ({ ...prev, [id]: nextPos }));
      } else {
        setSandboxPositions((prev) => ({ ...prev, [id]: nextPos }));
      }
    },
    [activeTab]
  );

  const handleToggleJumper = useCallback(
    (jumperKey, forceFromUI = false) => {
      if (!forceFromUI && (interactionMode === 'move' || interactionMode === 'unplug')) return;
      const nextVal = !jumpers[jumperKey];
      const isTp2Cap = [
        'module_mcm3:C1',
        'module_mcm3:C2',
        'module_mcm3:C3',
        'module_mcm3:C4',
        'module_mcm3:C5',
      ].includes(jumperKey);
      const isTp2Rectifier =
        montage.id === 'tp2_mono_alternance' || montage.id === 'tp2_pont_graetz';

      setJumpers((prev) => {
        const next = { ...prev, [jumperKey]: nextVal };
        if (nextVal && isTp2Cap) {
          for (const k of [
            'module_mcm3:C1',
            'module_mcm3:C2',
            'module_mcm3:C3',
            'module_mcm3:C4',
            'module_mcm3:C5',
          ]) {
            if (k !== jumperKey) next[k] = false;
          }
          if (!practiceMode && (montage.id === 'tp2_pont_graetz' || montage.id === 'tp2_mono_alternance')) {
            const cap = jumperKey.split(':')[1];
            if (cap === 'C1' || cap === 'C3') next['module_mcm3:J27'] = true;
          }
        }
        return next;
      });

      // Only auto-sync variant outside Mode Examen so exam requirements cannot be bypassed
      const capName = jumperKey.split(':')[1];
      if (!practiceMode && isTp2Cap && isTp2Rectifier && ['C1', 'C3', 'C5'].includes(capName)) {
        if (nextVal) setVariant(capName);
        else if (capName === variant) setVariant('sans_filtre');
      }
      setHoveredWireId(null);
      setActiveFocusStepId(null);
      setHighlightedJumper(null);
      if (!forceFromUI) setVerificationResult(null);
    },
    [interactionMode, jumpers, montage.id, practiceMode, variant]
  );

  const handleToggleSandboxJumper = useCallback(
    (jumperKey) => {
      if (interactionMode === 'move' || interactionMode === 'unplug') return;
      setSandboxJumpers((prev) => ({ ...prev, [jumperKey]: !prev[jumperKey] }));
    },
    [interactionMode]
  );

  const handleManualPickWireColor = useCallback((hex) => {
    setActiveWireColor(hex);
    setUserPickedColor(true);
  }, []);

  const handleSelectTerminal = useCallback(
    (terminalFullId) => {
      if (!terminalFullId) {
        setSelectedTerminal(null);
        return;
      }
      if (interactionMode === 'move' || interactionMode === 'unplug') return;
      setHoveredWireId(null);
      if (!selectedTerminal) {
        setSelectedTerminal(terminalFullId);
        // Smart polarity hint ONLY outside Mode Examen and if user hasn't picked a color
        if (!userPickedColor && !practiceMode) {
          const pol = getTerminalPolarity(terminalFullId);
          if (pol === 'pos') setActiveWireColor('#ef4444');
          else if (pol === 'neg') setActiveWireColor('#18181b');
        }
        return;
      }
      if (selectedTerminal === terminalFullId) {
        setSelectedTerminal(null);
        return;
      }

      const dup = activeWires.some(
        (w) =>
          (w.from === selectedTerminal && w.to === terminalFullId) ||
          (w.from === terminalFullId && w.to === selectedTerminal)
      );
      if (!dup) {
        const colorToUse = activeWireColor;
        setActiveWires((prev) => [
          ...prev,
          {
            id: `w-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            from: selectedTerminal,
            to: terminalFullId,
            color: colorToUse,
          },
        ]);
        colorIdxRef.current = (colorIdxRef.current + 1) % CYCLE_COLORS.length;
        setActiveWireColor(CYCLE_COLORS[colorIdxRef.current].hex);
        setUserPickedColor(false);
        setVerificationResult(null);
        setActiveFocusStepId(null);
        setHighlightedTerminals([]);
        setHighlightedJumper(null);
      }
      setSelectedTerminal(null);
    },
    [interactionMode, selectedTerminal, activeWires, activeWireColor, userPickedColor, practiceMode, setActiveWires]
  );

  const handleUnplugWire = useCallback(
    (wireId, keepOverlay = false) => {
      setActiveWires((prev) => prev.filter((w) => w.id !== wireId));
      setHoveredWireId((prev) => (prev === wireId ? null : prev));
      if (!keepOverlay) setVerificationResult(null);
    },
    [setActiveWires]
  );

  const handleAutoWire = useCallback(() => {
    if (practiceMode) return;
    setTrainerWires(montage.getAutoWires(variant).map((w) => ({ ...w })));
    const nextJumpers = {};
    const req = montage.getRequiredJumpers ? montage.getRequiredJumpers(variant) : [];
    for (const j of req) nextJumpers[j] = true;
    setJumpers(nextJumpers);
    setSourceVoltage((prev) => (prev > 0 ? prev : montage.targetVoltage || 12));
    setTheveninOpenCircuit(false);
    setManualCalibre(false);
    setCustomCalibres({});
    setPowerOn(true);
    setSelectedTerminal(null);
    setHoveredWireId(null);
    setActiveFocusStepId(null);
    setHighlightedTerminals([]);
    setHighlightedJumper(null);
    setPanTargetPoint(null);
    setVerificationResult(null);
    if (!isDesktop) setSidebarOpen(false);
  }, [montage, variant, practiceMode, isDesktop]);

  const handleClearWires = useCallback(() => {
    setActiveWires([]);
    if (activeTab === 'trainer') {
      setJumpers({});
      setPowerOn(false);
    } else {
      setSandboxJumpers({});
      setSandboxPowerOn(false);
    }
    setSelectedTerminal(null);
    setHoveredWireId(null);
    setActiveFocusStepId(null);
    setHighlightedTerminals([]);
    setHighlightedJumper(null);
    setPanTargetPoint(null);
    setVerificationResult(null);
  }, [setActiveWires, activeTab]);

  const handleResetPositions = useCallback(() => {
    setFocusedMeterId(null);
    setPanTargetPoint(null);
    setCameraFocus('center');
    setCameraResetNonce((n) => n + 1);
    if (activeTab === 'trainer') {
      setTrainerPositions(montage.getDefaultPositions(variant));
    } else {
      const { positions } = buildShowcaseLayout(sandboxIds);
      setSandboxPositions(positions);
    }
  }, [activeTab, montage, variant, sandboxIds]);

  const handleSpawnInstrument = useCallback(
    (baseType) => {
      const alreadyExists = sandboxIds.includes(baseType);
      const instanceId = alreadyExists ? `${baseType}#${spawnCounterRef.current++}` : baseType;
      const spec = getCatalogSpec(baseType);
      const w = spec?.footprint?.width ?? 0.2;
      const d = spec?.footprint?.depth ?? 0.2;
      const halfW = w / 2;
      const halfD = d / 2;
      const existingBoxes = sandboxIds.map((id) => {
        const s = getCatalogSpec(id);
        const pos = sandboxPositions[id] || s?.defaultPosition || [0, 0, 0];
        return {
          x0: pos[0] - (s?.footprint?.width ?? 0.2) / 2 - 0.015,
          x1: pos[0] + (s?.footprint?.width ?? 0.2) / 2 + 0.015,
          z0: pos[2] - (s?.footprint?.depth ?? 0.2) / 2 - 0.015,
          z1: pos[2] + (s?.footprint?.depth ?? 0.2) / 2 + 0.015,
        };
      });
      let chosen = [0, 0, 0.04];
      outer: for (const z of [0.06, -0.12, 0.24, -0.22, 0.30]) {
        if (z - halfD < -0.33 || z + halfD > 0.44) continue;
        for (let x = -0.78 + halfW; x <= 0.78 - halfW; x += 0.08) {
          const hits = existingBoxes.some(
            (b) => x + halfW > b.x0 && x - halfW < b.x1 && z + halfD > b.z0 && z - halfD < b.z1
          );
          if (!hits) {
            chosen = [Number(x.toFixed(3)), 0, Number(z.toFixed(3))];
            break outer;
          }
        }
      }
      setSandboxIds((prev) => [...prev, instanceId]);
      setSandboxPositions((p) => ({
        ...p,
        [instanceId]: chosen,
      }));
    },
    [sandboxIds, sandboxPositions]
  );

  const handleRemoveInstrument = useCallback((instanceId) => {
    setSandboxIds((prev) => prev.filter((id) => id !== instanceId));
    setSandboxWires((prev) => {
      const removedIds = new Set();
      const kept = prev.filter((w) => {
        const drop = w.from.startsWith(`${instanceId}:`) || w.to.startsWith(`${instanceId}:`);
        if (drop) removedIds.add(w.id);
        return !drop;
      });
      if (removedIds.size > 0) {
        setHoveredWireId((h) => (removedIds.has(h) ? null : h));
      }
      return kept;
    });
    setSandboxJumpers((prev) => {
      const next = { ...prev };
      for (const k of Object.keys(next)) {
        if (k.startsWith(`${instanceId}:`)) delete next[k];
      }
      return next;
    });
    setSandboxPositions((prev) => {
      const next = { ...prev };
      delete next[instanceId];
      return next;
    });
    setSandboxCustomCalibres((prev) => {
      const next = { ...prev };
      delete next[instanceId];
      return next;
    });
    setSelectedTerminal((prev) => (prev && prev.startsWith(`${instanceId}:`) ? null : prev));
    setFocusedMeterId((prev) => (prev === instanceId ? null : prev));
  }, []);

  const handleLoadAllShowcase = useCallback(() => {
    const { ids, positions } = buildShowcaseLayout();
    setSandboxIds(ids);
    setSandboxPositions(positions);
    setSandboxWires([]);
    setSandboxJumpers({});
    setSandboxCustomCalibres({});
    setSelectedTerminal(null);
    setHoveredWireId(null);
    setFocusedMeterId(null);
  }, []);

  const handleClearBench = useCallback(() => {
    setSandboxIds([]);
    setSandboxPositions({});
    setSandboxWires([]);
    setSandboxJumpers({});
    setSandboxCustomCalibres({});
    setSandboxPowerOn(false);
    setSelectedTerminal(null);
    setHoveredWireId(null);
    setFocusedMeterId(null);
  }, []);

  const validation = useMemo(
    () =>
      validateMontage({
        montage,
        variant,
        wires: trainerWires,
        jumpers,
        strictColors,
        theveninOpenCircuit,
        ch2Invert,
        forceXY: scopeSettings.forceXY,
      }),
    [montage, variant, trainerWires, jumpers, strictColors, theveninOpenCircuit, ch2Invert, scopeSettings.forceXY]
  );

  // Automatically trip power off if a critical fault is introduced while powered on
  useEffect(() => {
    if (powerOn && validation.status === 'danger') {
      setPowerOn(false);
    }
  }, [powerOn, validation.status]);

  const simulation = useMemo(
    () =>
      solveMontageCircuit({
        montage,
        variant,
        wires: trainerWires,
        jumpers,
        sourceVoltage,
        powerOn,
        decadeR4,
        decadeR3,
        theveninOpenCircuit,
        baseCurrentUa,
        gbfAmplitudeMv,
        secDiv: scopeSettings.secDiv,
        ch2Invert,
        customCalibres: manualCalibre ? customCalibres : {},
        validation,
      }),
    [
      montage,
      variant,
      trainerWires,
      jumpers,
      sourceVoltage,
      powerOn,
      decadeR4,
      decadeR3,
      theveninOpenCircuit,
      baseCurrentUa,
      gbfAmplitudeMv,
      scopeSettings.secDiv,
      ch2Invert,
      manualCalibre,
      customCalibres,
      validation,
    ]
  );

  const sandboxSimulation = useMemo(() => {
    const meterStatuses = {};
    const needles = {};
    for (const id of sandboxIds) {
      const base = id.split('#')[0];
      if (!ANALOG_METER_BASES.includes(base)) continue;
      const cal = sandboxCustomCalibres[id] ?? getMeterDefaultManualCalibre(base);
      const spec = getCatalogSpec(id);
      const unit =
        base === 'galvano_jinling' ? 'µA' : base === 'multimeter_phywe_a' ? 'mA' : 'V';
      const { entry } = buildMeterStatus({
        id,
        base,
        label: spec?.shortName || base,
        signedVal: 0,
        unit,
        customCalibres: { [id]: cal },
        active: false,
        centerZero: base === 'galvano_jinling',
      });
      meterStatuses[id] = entry;
      needles[id] = 0;
    }
    return {
      active: true,
      breakerTripped: false,
      needles,
      overloads: {},
      meterStatuses,
      oscilloscopeData: { active: false },
    };
  }, [sandboxIds, sandboxCustomCalibres]);

  const enableManualCalibreWithDefaults = useCallback(() => {
    setCustomCalibres((prev) => ({
      ...buildDefaultManualCalibresForMontage(montage, variant),
      ...prev,
    }));
    setManualCalibre(true);
  }, [montage, variant]);

  const handleToggleManualCalibre = useCallback(() => {
    if (practiceMode) return;
    if (manualCalibre) {
      setManualCalibre(false);
      setCustomCalibres({});
    } else {
      enableManualCalibreWithDefaults();
    }
  }, [practiceMode, manualCalibre, enableManualCalibreWithDefaults]);

  const handleTogglePracticeMode = useCallback(() => {
    const next = !practiceMode;
    setPracticeMode(next);
    if (next) {
      // Fresh exam bench: clear wires, jumpers, open-circuit switch, power, and lock manual calibre
      setTrainerWires([]);
      setJumpers({});
      setPowerOn(false);
      setShowCurrentFlow(false);
      setTheveninOpenCircuit(false);
      setSelectedTerminal(null);
      setHoveredWireId(null);
      setActiveFocusStepId(null);
      setHighlightedTerminals([]);
      setHighlightedJumper(null);
      setPanTargetPoint(null);
      setVerificationResult(null);
      setCustomCalibres(buildDefaultManualCalibresForMontage(montage, variant));
      setManualCalibre(true);
      if (montage.id === 'tp1_thevenin') {
        setDecadeR4(1);
        setDecadeR3(0);
      }
    } else {
      setManualCalibre(false);
    }
  }, [practiceMode, montage, variant]);

  const handleSelectCalibre = useCallback(
    (meterId, cal) => {
      if (activeTab === 'sandbox') {
        setSandboxCustomCalibres((prev) => ({ ...prev, [meterId]: cal }));
        return;
      }
      if (!manualCalibre) {
        // Seed sibling meters from their current live auto-calibre so they don't jump/overload
        const seeded = {};
        const insts = montage.getInstruments(variant) || [];
        for (const id of insts) {
          const base = id.split('#')[0];
          if (ANALOG_METER_BASES.includes(base)) {
            seeded[id] = simulation.meterStatuses?.[id]?.calibre ?? getMeterDefaultManualCalibre(base);
          }
        }
        setCustomCalibres({ ...seeded, [meterId]: cal });
        setManualCalibre(true);
      } else {
        setCustomCalibres((prev) => ({ ...prev, [meterId]: cal }));
      }
    },
    [activeTab, manualCalibre, montage, variant, simulation.meterStatuses]
  );

  const handleVerifyMontage = useCallback(() => {
    setFocusedMeterId(null);
    setVerificationResult({ ...validation, checkedAt: Date.now() });
    if (!isDesktop) setSidebarOpen(false);
  }, [validation, isDesktop]);

  const handleTogglePower = useCallback(() => {
    if (!powerOn && validation.status === 'danger') {
      setFocusedMeterId(null);
      setVerificationResult({ ...validation, checkedAt: Date.now() });
      if (!isDesktop) setSidebarOpen(false);
      return;
    }
    setPowerOn((prev) => !prev);
  }, [powerOn, validation, isDesktop]);

  const handleTurnPowerOnFromOverlay = useCallback(() => {
    if (activeTab === 'sandbox') {
      setSandboxPowerOn(true);
      return;
    }
    if (validation.status === 'danger') {
      setVerificationResult({ ...validation, checkedAt: Date.now() });
      return;
    }
    if (sourceVoltage <= 0 && montage.targetVoltage > 0) {
      setSourceVoltage(montage.targetVoltage);
    }
    setPowerOn(true);
  }, [activeTab, validation, sourceVoltage, montage.targetVoltage]);

  const panToTerminalPair = useCallback(
    (fromId, toId) => {
      if (!fromId || !toId) return;
      const [fi, ft] = fromId.split(':');
      const [ti, tt] = toId.split(':');
      const p1 = getTerminalWorldPosition(fi, ft, activePositions);
      const p2 = getTerminalWorldPosition(ti, tt, activePositions);
      setFocusedMeterId(null);
      setPanTargetPoint({ x: (p1[0] + p2[0]) / 2, z: (p1[2] + p2[2]) / 2, dist: 0.72, ts: Date.now() });
    },
    [activePositions]
  );

  const panToJumper = useCallback(
    (jKey) => {
      if (!jKey || !jKey.includes(':')) return;
      const [instId, jmpId] = jKey.split(':');
      const p = getJumperWorldPosition(instId, jmpId, activePositions);
      setFocusedMeterId(null);
      setPanTargetPoint({ x: p[0], z: p[2], dist: 0.44, ts: Date.now() });
    },
    [activePositions]
  );

  const handleFocusStep = useCallback(
    (item, forceFocus = false) => {
      if (!item) return;
      setHoveredWireId(null);
      if (item.type === 'jumper') {
        if (!forceFocus && activeFocusStepId === item.id) {
          setActiveFocusStepId(null);
          setHighlightedJumper(null);
          return;
        }
        setActiveFocusStepId(item.id);
        setHighlightedTerminals([]);
        setHighlightedJumper(item.jumper);
        panToJumper(item.jumper);
        if (!isDesktop) setSidebarOpen(false);
        return;
      }
      if (!forceFocus && activeFocusStepId === item.id) {
        setActiveFocusStepId(null);
        setHighlightedTerminals([]);
        return;
      }
      setActiveFocusStepId(item.id);
      setHighlightedJumper(null);
      setHighlightedTerminals([item.a, item.b]);
      panToTerminalPair(item.a, item.b);
      if (!isDesktop) setSidebarOpen(false);
    },
    [activeFocusStepId, panToJumper, panToTerminalPair, isDesktop]
  );

  const handleLocateWire = useCallback(
    (wire) => {
      if (!wire) return;
      setHoveredWireId(wire.id);
      setActiveFocusStepId(null);
      setHighlightedTerminals([]);
      setHighlightedJumper(null);
      panToTerminalPair(wire.from, wire.to);
      if (!isDesktop) setSidebarOpen(false);
    },
    [panToTerminalPair, isDesktop]
  );

  const handleLocateJumper = useCallback(
    (jKey) => {
      if (!jKey) return;
      setHoveredWireId(null);
      const matchedItem = (validation?.checklist || []).find(
        (c) => c.type === 'jumper' && c.jumper === jKey
      );
      setActiveFocusStepId(matchedItem ? matchedItem.id : `locate-${jKey}`);
      setHighlightedTerminals([]);
      setHighlightedJumper(jKey);
      panToJumper(jKey);
      if (!isDesktop) setSidebarOpen(false);
    },
    [validation?.checklist, panToJumper, isDesktop]
  );

  const liveDanger = activeTab === 'trainer' && !practiceMode && validation.status === 'danger';
  const liveWarning = activeTab === 'trainer' && !practiceMode && (validation.warnings?.length || 0) > 0;
  const activeCulpritWireIds = liveDanger ? validation.culpritWireIds || [] : [];
  const activeWarningWireIds = liveWarning ? validation.warningCulpritWireIds || [] : [];
  const activeCulpritJumperIds = liveDanger ? validation.culpritJumperIds || [] : [];

  const activeJumperCount = Object.values(activeJumpers).filter(Boolean).length;
  const activeSimulation = activeTab === 'trainer' ? simulation : sandboxSimulation;
  const activePowerOn = activeTab === 'trainer' ? powerOn : sandboxPowerOn;
  const focusedMeterStatus = focusedMeterId ? activeSimulation.meterStatuses?.[focusedMeterId] : null;
  const focusedBase = focusedMeterId ? focusedMeterId.split('#')[0] : null;
  const currentFlowInfo = useMemo(() => {
    if (!showCurrentFlow || (activeTab === 'trainer' && practiceMode)) return null;
    return describeCurrentFlow({
      montageId: activeTab === 'trainer' ? montageId : '',
      jumpers: activeJumpers,
      powerOn: activePowerOn,
      simulationActive: Boolean(activeSimulation?.active),
      activeInstrumentIds,
      wires: activeWires,
    });
  }, [showCurrentFlow, activeTab, practiceMode, montageId, activeJumpers, activePowerOn, activeSimulation?.active, activeInstrumentIds, activeWires]);

  return (
    <div className="flex flex-col w-screen h-dvh overflow-hidden bg-slate-950">
      <TopBar
        activeTab={activeTab}
        onChangeTab={(t) => {
          setActiveTab(t);
          setSelectedTerminal(null);
          setFocusedMeterId(null);
          setShowColorCodeModal(false);
          setHighlightedTerminals([]);
          setHighlightedJumper(null);
        }}
        montage={montage}
        variant={variant}
        onChangeVariant={handleChangeVariant}
        onOpenSelector={() => setShowEntrySelector(true)}
        cameraMode={cameraMode}
        onChangeCameraMode={(m) => {
          setFocusedMeterId(null);
          setPanTargetPoint(null);
          setCameraMode(m);
        }}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((o) => !o)}
      />

      <div className="relative flex flex-1 min-h-0 overflow-hidden">
      <main className="relative flex-1 min-w-0 h-full overflow-hidden">

        <SceneErrorBoundary>
        <LabScene
          cameraMode={cameraMode}
          cameraFocus={cameraFocus}
          cameraResetNonce={cameraResetNonce}
          focusedMeterId={focusedMeterId}
          panTargetPoint={panTargetPoint}
          navVelocityRef={navVelocityRef}
          wakeNavRef={wakeNavRef}
          onZoomInstrument={(id) => {
            setPanTargetPoint(null);
            setFocusedMeterId((prev) => (prev === id ? null : id));
          }}
          interactionMode={interactionMode}
          activeWireColor={activeWireColor}
          showLabels={showLabels}
          showCurrentFlow={activeTab === 'trainer' && practiceMode ? false : showCurrentFlow}
          activeInstrumentIds={activeInstrumentIds}
          instrumentPositions={activePositions}
          onMoveInstrument={handleMoveInstrument}
          wires={activeWires}
          culpritWireIds={activeCulpritWireIds}
          warningWireIds={activeWarningWireIds}
          culpritJumperIds={activeCulpritJumperIds}
          selectedTerminal={selectedTerminal}
          highlightedTerminals={activeTab === 'trainer' && !practiceMode ? highlightedTerminals : []}
          highlightedJumper={activeTab === 'trainer' && !practiceMode ? highlightedJumper : null}
          onSelectTerminal={handleSelectTerminal}
          hoveredWireId={hoveredWireId}
          onHoverWire={setHoveredWireId}
          onUnplugWire={handleUnplugWire}
          jumpers={activeJumpers}
          onToggleJumper={activeTab === 'trainer' ? handleToggleJumper : handleToggleSandboxJumper}
          powerOn={activePowerOn}
          sourceVoltage={sourceVoltage}
          baseCurrentUa={baseCurrentUa}
          gbfAmplitudeMv={gbfAmplitudeMv}
          montageId={activeTab === 'trainer' ? montageId : ''}
          scopeSettings={scopeSettings}
          ch2Invert={ch2Invert}
          decadeR4={decadeR4}
          decadeR3={decadeR3}
          onChangeDecadeR4={setDecadeR4}
          onChangeDecadeR3={setDecadeR3}
          simulation={activeSimulation}
        />
        </SceneErrorBoundary>

        {activeTab === 'trainer' && (
          <VerificationOverlay
            result={verificationResult ? validation : null}
            montage={montage}
            sourceVoltage={sourceVoltage}
            wires={trainerWires}
            powerOn={powerOn}
            practiceMode={practiceMode}
            onUnplugWire={(wireId) => handleUnplugWire(wireId, true)}
            onLocateWire={handleLocateWire}
            onLocateJumper={handleLocateJumper}
            onToggleJumper={handleToggleJumper}
            onShowStep={handleFocusStep}
            onTurnPowerOn={handleTurnPowerOnFromOverlay}
            onOpenScope={() => {
              setVerificationResult(null);
              setFocusedMeterId('oscillo_caltek');
            }}
            onDismiss={() => setVerificationResult(null)}
          />
        )}

        {focusedBase === 'oscillo_caltek' && !verificationResult && (
          <ScopeZoomHUD
            open={true}
            powerOn={activePowerOn}
            practiceMode={activeTab === 'trainer' && practiceMode}
            oscilloscopeData={activeSimulation.oscilloscopeData}
            scopeSettings={scopeSettings}
            onChangeScopeSettings={setScopeSettings}
            ch2Invert={ch2Invert}
            onToggleCh2Invert={() => setCh2Invert((v) => !v)}
            onTurnPowerOn={handleTurnPowerOnFromOverlay}
            onClose={() => {
              setPanTargetPoint(null);
              setFocusedMeterId(null);
            }}
          />
        )}

        {focusedMeterStatus && !verificationResult && (
          <MeterZoomHUD
            meterId={focusedMeterId}
            meterStatus={focusedMeterStatus}
            powerOn={activePowerOn}
            practiceMode={activeTab === 'trainer' && practiceMode}
            onTurnPowerOn={handleTurnPowerOnFromOverlay}
            manualCalibre={activeTab === 'sandbox' ? true : manualCalibre}
            onSelectCalibre={handleSelectCalibre}
            onToggleManualCalibre={activeTab === 'trainer' ? handleToggleManualCalibre : null}
            onExitZoom={() => {
              setPanTargetPoint(null);
              setFocusedMeterId(null);
            }}
          />
        )}

        {focusedMeterId &&
          focusedBase !== 'oscillo_caltek' &&
          !focusedMeterStatus &&
          !verificationResult && (
            <div className="absolute top-2.5 left-3 z-30 flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/95 border border-emerald-500/40 shadow-lg text-xs text-slate-100">
              <span className="font-semibold text-emerald-300">
                Zoom {getCatalogSpec(focusedMeterId)?.shortName || focusedBase}
              </span>
              <button
                type="button"
                onClick={() => {
                  setPanTargetPoint(null);
                  setFocusedMeterId(null);
                }}
                className="px-2 py-0.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold transition"
              >
                Quitter (Échap) ✕
              </button>
            </div>
          )}

        {currentFlowInfo && !verificationResult && !focusedMeterId && (
          <div
            className={`pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-slate-950/95 border shadow-lg text-[11px] leading-snug max-w-[calc(100%-20px)] sm:max-w-[700px] ${
              currentFlowInfo.status === 'short'
                ? 'border-red-500/80 text-red-100 bg-red-950/95'
                : currentFlowInfo.status === 'blocked'
                  ? 'border-amber-500/65 text-amber-100'
                  : currentFlowInfo.status === 'flowing'
                    ? 'border-emerald-400/50 text-emerald-100'
                    : 'border-slate-600/60 text-slate-200'
            }`}
          >
            <span
              className={`px-1.5 py-0.5 rounded-md font-bold shrink-0 ${
                currentFlowInfo.status === 'short'
                  ? 'bg-red-500/30 text-red-200'
                  : currentFlowInfo.status === 'blocked'
                    ? 'bg-amber-500/25 text-amber-300'
                    : currentFlowInfo.status === 'flowing'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-slate-700/60 text-slate-200'
              }`}
            >
              {currentFlowInfo.status === 'short'
                ? '🔴 Court-circuit'
                : currentFlowInfo.status === 'blocked'
                  ? '⛔ Bloqué'
                  : '⚡ Courant'}
            </span>
            <span className="font-medium">{currentFlowInfo.text}</span>
          </div>
        )}

        {/* ELT-parity Floating Top-Center Diagnostic / Next-Step Pill when sidebar is closed (or on mobile) */}
        {activeTab === 'trainer' &&
          !practiceMode &&
          !verificationResult &&
          !focusedMeterId &&
          !currentFlowInfo &&
          (!sidebarOpen || !isDesktop) &&
          (() => {
            const chk = validation?.checklist || [];
            const doneCnt = chk.filter((c) => c.done).length;
            const nextStep = chk.find((c) => !c.done);
            if (validation?.status === 'danger') {
              const firstErr = validation.errors?.[0];
              const firstCulpritWire = trainerWires.find((w) => (validation.culpritWireIds || []).includes(w.id));
              const firstCulpritJumper = validation.culpritJumperIds?.[0];
              return (
                <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-red-950/95 border border-red-500/70 shadow-lg text-[11px] text-red-100 max-w-[calc(100%-20px)]">
                  <span className="font-bold text-red-300 truncate">
                    ⚠ {firstErr?.title || 'Défaut critique détecté'}
                  </span>
                  {(firstCulpritWire || firstCulpritJumper) && (
                    <button
                      type="button"
                      onClick={() =>
                        firstCulpritWire
                          ? handleLocateWire(firstCulpritWire)
                          : handleLocateJumper(firstCulpritJumper)
                      }
                      className="px-2 py-0.5 rounded-full bg-red-600 hover:bg-red-500 text-white font-bold shrink-0"
                    >
                      Voir
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleVerifyMontage}
                    className="px-2 py-0.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold shrink-0"
                  >
                    Détails
                  </button>
                </div>
              );
            }
            if (validation?.status === 'warning') {
              const firstWarn = validation.warnings?.[0];
              const firstWarnWire = trainerWires.find((w) => (validation.warningCulpritWireIds || []).includes(w.id));
              return (
                <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-950/95 border border-amber-400/60 shadow-lg text-[11px] text-amber-100 max-w-[calc(100%-20px)]">
                  <span className="font-bold text-amber-300 truncate">
                    ⚠ {firstWarn?.title || 'Avertissement câblage'}
                  </span>
                  {firstWarnWire && (
                    <button
                      type="button"
                      onClick={() => handleLocateWire(firstWarnWire)}
                      className="px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 font-bold shrink-0"
                    >
                      Voir
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleVerifyMontage}
                    className="px-2 py-0.5 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold shrink-0"
                  >
                    Détails
                  </button>
                </div>
              );
            }
            if (nextStep) {
              const isShowingNext = activeFocusStepId === nextStep.id;
              return (
                <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-950/95 border border-cyan-500/45 shadow-lg text-[11px] text-slate-100 max-w-[calc(100%-20px)]">
                  <span className="px-1.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 font-mono font-bold shrink-0">
                    {doneCnt + 1}/{chk.length}
                  </span>
                  <span className="truncate font-medium">{nextStep.label}</span>
                  <button
                    type="button"
                    onClick={() => handleFocusStep(nextStep)}
                    className={`px-2 py-0.5 rounded-full font-bold shrink-0 transition ${
                      isShowingNext
                        ? 'bg-cyan-400 text-slate-950'
                        : 'bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-200 border border-cyan-400/50'
                    }`}
                  >
                    {isShowingNext ? 'Masquer' : 'Voir'}
                  </button>
                </div>
              );
            }
            return null;
          })()}

        {showNavPad && !verificationResult && !focusedMeterId && (
          <MobileNavPad
            navVelocityRef={navVelocityRef}
            onWakeNav={() => wakeNavRef.current && wakeNavRef.current()}
            onResetCenter={() => {
              setPanTargetPoint(null);
              setCameraFocus('center');
              setCameraResetNonce((n) => n + 1);
            }}
            hasSelectedTerminal={Boolean(selectedTerminal)}
          />
        )}

        <BottomToolDock
          interactionMode={interactionMode}
          onChangeInteractionMode={handleChangeInteractionMode}
          activeWireColor={activeWireColor}
          onChangeWireColor={handleManualPickWireColor}
          cameraFocus={cameraFocus}
          onChangeCameraFocus={(f) => {
            setFocusedMeterId(null);
            setPanTargetPoint(null);
            setCameraFocus(f);
          }}
          showLabels={showLabels}
          onToggleLabels={() => setShowLabels((s) => !s)}
          showCurrentFlow={activeTab === 'trainer' && practiceMode ? false : showCurrentFlow}
          onToggleCurrentFlow={() => { if (activeTab === 'trainer' && practiceMode) return; setShowCurrentFlow((s) => !s); }}
          showNavPad={showNavPad}
          onToggleNavPad={() => setShowNavPad((v) => !v)}
          practiceMode={activeTab === 'trainer' && practiceMode}
          onClearWires={handleClearWires}
          onResetPositions={handleResetPositions}
          onVerifyMontage={activeTab === 'trainer' ? handleVerifyMontage : null}
          wireCount={activeWires.length}
          jumperCount={activeJumperCount}
          selectedTerminal={selectedTerminal}
          onCancelSelection={() => setSelectedTerminal(null)}
        />
      </main>

      {/* Mobile backdrop when sidebar drawer is open */}
      {sidebarOpen && !isDesktop && (
        <div
          className="fixed inset-0 z-[35] bg-slate-950/60"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Right Sidebar: docked on desktop (>=900px), slide-over drawer on mobile */}
      {sidebarOpen && (
        <div
          className={`${
            isDesktop
              ? 'w-80 shrink-0 h-full border-l border-slate-800 bg-slate-950 overflow-y-auto'
              : 'fixed top-0 right-0 bottom-0 z-40 w-[85vw] max-w-80 border-l border-slate-700 bg-slate-950/95 shadow-2xl overflow-y-auto'
          }`}
        >
          {!isDesktop && (
            <div className="sticky top-0 z-10 flex items-center justify-between px-3 py-2 bg-slate-950/95 border-b border-slate-800">
              <span className="text-xs font-bold text-emerald-300">Panneau TP ELN</span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 text-xs font-semibold text-slate-200"
              >
                Fermer ✕
              </button>
            </div>
          )}
          {activeTab === 'trainer' ? (
            <ControlSidebar
              montage={montage}
              variant={variant}
              sourceVoltage={sourceVoltage}
              onChangeSourceVoltage={setSourceVoltage}
              powerOn={powerOn}
              onTogglePower={handleTogglePower}
              wires={trainerWires}
              hoveredWireId={hoveredWireId}
              onHoverWire={setHoveredWireId}
              onHoverChecklistStep={setHighlightedTerminals}
              onHoverChecklistJumper={setHighlightedJumper}
              activeFocusStepId={activeFocusStepId}
              onFocusStep={handleFocusStep}
              onLocateWire={handleLocateWire}
              onLocateJumper={handleLocateJumper}
              onUnplugWire={handleUnplugWire}
              jumpers={jumpers}
              onToggleJumper={handleToggleJumper}
              onAutoWire={handleAutoWire}
              onClearWires={handleClearWires}
              onVerifyMontage={handleVerifyMontage}
              practiceMode={practiceMode}
              onTogglePracticeMode={handleTogglePracticeMode}
              strictColors={strictColors}
              onToggleStrictColors={() => {
                setStrictColors((s) => !s);
                setVerificationResult(null);
              }}
              decadeR4={decadeR4}
              onChangeDecadeR4={setDecadeR4}
              decadeR3={decadeR3}
              onChangeDecadeR3={setDecadeR3}
              theveninOpenCircuit={theveninOpenCircuit}
              onToggleTheveninOpenCircuit={() => {
                setTheveninOpenCircuit((o) => !o);
                setVerificationResult(null);
              }}
              baseCurrentUa={baseCurrentUa}
              onChangeBaseCurrentUa={setBaseCurrentUa}
              gbfAmplitudeMv={gbfAmplitudeMv}
              onChangeGbfAmplitudeMv={setGbfAmplitudeMv}
              onOpenColorCode={() => { setShowColorCodeModal(true); if (!isDesktop) setSidebarOpen(false); }}
              manualCalibre={manualCalibre}
              onToggleManualCalibre={handleToggleManualCalibre}
              focusedMeterId={focusedMeterId}
              onFocusMeter={(id) => {
                setPanTargetPoint(null);
                setFocusedMeterId(id);
                if (!isDesktop && id) setSidebarOpen(false);
              }}
              validation={validation}
              simulation={simulation}
            />
          ) : (
            <SandboxSidebar
              activeInstrumentIds={sandboxIds}
              powerOn={sandboxPowerOn}
              onTogglePower={() => setSandboxPowerOn((p) => !p)}
              onSpawnInstrument={handleSpawnInstrument}
              onRemoveInstrument={handleRemoveInstrument}
              onLoadAllShowcase={handleLoadAllShowcase}
              onClearBench={handleClearBench}
              wires={sandboxWires}
              hoveredWireId={hoveredWireId}
              onHoverWire={setHoveredWireId}
              onUnplugWire={handleUnplugWire}
            />
          )}
        </div>
      )}

      </div>

      <ColorCodeModal
        open={showColorCodeModal}
        practiceMode={practiceMode}
        onClose={() => setShowColorCodeModal(false)}
      />

      {showEntrySelector && (
        <EntrySelector
          currentMontageId={montageId}
          currentVariant={variant}
          activeTab={activeTab}
          onSelectMontage={loadMontage}
          onOpenSandbox={handleOpenSandbox}
          onClose={() => setShowEntrySelector(false)}
          canClose={hasPickedOnce}
          practiceMode={practiceMode}
        />
      )}
    </div>
  );
}
