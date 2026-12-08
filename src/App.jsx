import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import LabScene from './models/LabScene.jsx';
import TopBar from './ui/TopBar.jsx';
import BottomToolDock, { WIRE_COLORS } from './ui/BottomToolDock.jsx';
import ControlSidebar from './ui/ControlSidebar.jsx';
import SandboxSidebar from './ui/SandboxSidebar.jsx';
import EntrySelector from './ui/EntrySelector.jsx';
import VerificationOverlay from './ui/VerificationOverlay.jsx';
import MeterZoomHUD from './ui/MeterZoomHUD.jsx';
import ColorCodeModal from './ui/ColorCodeModal.jsx';
import ScopeZoomHUD from './ui/ScopeZoomHUD.jsx';

import { INSTRUMENT_LIST, getCatalogSpec, getTerminalPolarity } from './montages/instrumentCatalog.js';
import { MONTAGES_BY_ID } from './montages/montagesRegistry.js';
import { validateMontage } from './engine/netlistValidator.js';
import { getMeterMaxCalibre, solveMontageCircuit } from './engine/circuitSolver.js';

const CYCLE_COLORS = WIRE_COLORS.filter((c) => c.id !== 'black');

function buildShowcaseLayout() {
  const ids = INSTRUMENT_LIST.map((item) => item.id);
  const positions = {};
  const cols = 5;
  ids.forEach((id, idx) => {
    const row = Math.floor(idx / cols);
    const col = idx % cols;
    positions[id] = [-0.62 + col * 0.31, 0, -0.15 + row * 0.24];
  });
  return { ids, positions };
}

function buildMaxCalibresForMontage(montage, variant) {
  const next = {};
  const insts = montage.getInstruments(variant) || [];
  for (const id of insts) {
    const base = id.split('#')[0];
    if (['voltmeter', 'multimeter_phywe_v', 'multimeter_phywe_a', 'galvano_jinling'].includes(base)) {
      next[id] = getMeterMaxCalibre(base);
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

  const [trainerPositions, setTrainerPositions] = useState(() =>
    MONTAGES_BY_ID.tp1_loi_ohm.getDefaultPositions('default')
  );
  const [trainerWires, setTrainerWires] = useState([]);
  const [jumpers, setJumpers] = useState({});
  const [sourceVoltage, setSourceVoltage] = useState(12);
  const [powerOn, setPowerOn] = useState(false);
  const [practiceMode, setPracticeMode] = useState(false);
  const [strictColors, setStrictColors] = useState(false);
  const [decadeR4, setDecadeR4] = useState(2);
  const [decadeR3, setDecadeR3] = useState(8);
  const [theveninOpenCircuit, setTheveninOpenCircuit] = useState(false);
  const [baseCurrentUa, setBaseCurrentUa] = useState(45);
  const [gbfAmplitudeMv, setGbfAmplitudeMv] = useState(20);
  const [showColorCodeModal, setShowColorCodeModal] = useState(false);
  const [ch2Invert, setCh2Invert] = useState(false);
  const [scopeSettings, setScopeSettings] = useState({ ch1Vdiv: 10, ch2Vdiv: 10, forceXY: false });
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
    alim_ps1_psu: [-0.46, 0, -0.14],
    module_mcm1: [-0.04, 0, 0.14],
    oscillo_caltek: [0.46, 0, -0.1],
    voltmeter: [0.42, 0, 0.18],
    decade_psy_r4: [-0.46, 0, 0.16],
  }));
  const [sandboxWires, setSandboxWires] = useState([]);
  const spawnCounterRef = useRef(2);
  const colorIdxRef = useRef(0);

  const [selectedTerminal, setSelectedTerminal] = useState(null);
  const [hoveredWireId, setHoveredWireId] = useState(null);
  const [highlightedTerminals, setHighlightedTerminals] = useState([]);
  const [highlightedJumper, setHighlightedJumper] = useState(null);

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
      if (focusedMeterId) {
        setFocusedMeterId(null);
      setShowColorCodeModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showEntrySelector, hasPickedOnce, showColorCodeModal, sidebarOpen, isDesktop, verificationResult, selectedTerminal, focusedMeterId]);

  // Dismiss stale verification & safely cut power on wiring edits
  useEffect(() => {
    setVerificationResult(null);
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
      setDecadeR4(2);
      setDecadeR3(8);
      setTheveninOpenCircuit(false);
      setBaseCurrentUa(45);
      setGbfAmplitudeMv(20);
      setCh2Invert(nextM.id === 'tp2_zener_xy');
      if (nextM.id === 'tp2_zener_xy') setScopeSettings({ ch1Vdiv: 2, ch2Vdiv: 5, forceXY: true });
      else if (nextM.id === 'tp3_amplificateur_ec') setScopeSettings({ ch1Vdiv: 0.02, ch2Vdiv: 2, forceXY: false });
      else setScopeSettings({ ch1Vdiv: 10, ch2Vdiv: 10, forceXY: false });
      setPowerOn(false);
      setSelectedTerminal(null);
      setHoveredWireId(null);
      setVerificationResult(null);
      setFocusedMeterId(null);
      setShowColorCodeModal(false);
      setCustomCalibres(manualCalibre ? buildMaxCalibresForMontage(nextM, resolvedVar) : {});
      setCameraFocus('center');
      setActiveTab('trainer');
      setShowEntrySelector(false);
      setHasPickedOnce(true);
    },
    [manualCalibre]
  );

  const handleChangeVariant = useCallback(
    (nextVar) => {
      setVariant(nextVar);
      setSelectedTerminal(null);
      setFocusedMeterId(null);
      setShowColorCodeModal(false);
      setJumpers((prev) => {
        const next = { ...prev };
        if (montage.id === 'tp2_mono_alternance' || montage.id === 'tp2_pont_graetz') {
          for (const k of ['C1', 'C2', 'C3', 'C4', 'C5']) {
            delete next[`module_mcm3:${k}`];
          }
          if (!practiceMode && nextVar !== 'sans_filtre') next[`module_mcm3:${nextVar}`] = true;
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
    setVerificationResult(null);
    setFocusedMeterId(null);
  }, []);

  const activeInstrumentIds =
    activeTab === 'trainer' ? montage.getInstruments(variant) : sandboxIds;
  const activePositions = activeTab === 'trainer' ? trainerPositions : sandboxPositions;
  const activeWires = activeTab === 'trainer' ? trainerWires : sandboxWires;
  const setActiveWires = activeTab === 'trainer' ? setTrainerWires : setSandboxWires;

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
    (jumperKey) => {
      const nextVal = !jumpers[jumperKey];
      const isTp2Cap = ['module_mcm3:C1', 'module_mcm3:C2', 'module_mcm3:C3', 'module_mcm3:C4', 'module_mcm3:C5'].includes(jumperKey);
      const isTp2Rectifier =
        montage.id === 'tp2_mono_alternance' || montage.id === 'tp2_pont_graetz';

      setJumpers((prev) => {
        const next = { ...prev, [jumperKey]: nextVal };
        if (nextVal && isTp2Cap) {
          for (const k of ['module_mcm3:C1', 'module_mcm3:C2', 'module_mcm3:C3', 'module_mcm3:C4', 'module_mcm3:C5']) {
            if (k !== jumperKey) next[k] = false;
          }
        }
        return next;
      });

      if (isTp2Cap && isTp2Rectifier && ['C1', 'C3', 'C5'].includes(jumperKey.split(':')[1])) {
        setVariant(nextVal ? jumperKey.split(':')[1] : 'sans_filtre');
      }
      setVerificationResult(null);
    },
    [jumpers, montage.id]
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
      if (!selectedTerminal) {
        setSelectedTerminal(terminalFullId);
        // Smart polarity hint ONLY if user hasn't explicitly chosen a color for this wire
        if (!userPickedColor) {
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
      }
      setSelectedTerminal(null);
    },
    [selectedTerminal, activeWires, activeWireColor, userPickedColor, setActiveWires]
  );

  const handleUnplugWire = useCallback(
    (wireId) => {
      setActiveWires((prev) => prev.filter((w) => w.id !== wireId));
      setHoveredWireId((prev) => (prev === wireId ? null : prev));
      setVerificationResult((prev) => {
        if (!prev) return null;
        const remaining = (prev.culpritWireIds || []).filter((id) => id !== wireId);
        return remaining.length > 0 ? { ...prev, culpritWireIds: remaining } : null;
      });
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
    setSourceVoltage(montage.targetVoltage || 12);
    setSelectedTerminal(null);
    setHoveredWireId(null);
    setVerificationResult(null);
  }, [montage, variant, practiceMode]);

  const handleClearWires = useCallback(() => {
    setActiveWires([]);
    if (activeTab === 'trainer') setJumpers({});
    setSelectedTerminal(null);
    setHoveredWireId(null);
    setVerificationResult(null);
    setPowerOn(false);
  }, [setActiveWires, activeTab]);

  const handleResetPositions = useCallback(() => {
    setCameraFocus('center');
    if (activeTab === 'trainer') {
      setTrainerPositions(montage.getDefaultPositions(variant));
    } else {
      setSandboxPositions(() => {
        const next = {};
        const cols = 5;
        sandboxIds.forEach((id, idx) => {
          const spec = getCatalogSpec(id);
          const row = Math.floor(idx / cols);
          const col = idx % cols;
          next[id] = spec ? [-0.62 + col * 0.31, 0, -0.15 + row * 0.24] : [0, 0, 0];
        });
        return next;
      });
    }
  }, [activeTab, montage, variant, sandboxIds]);

  const handleSpawnInstrument = useCallback(
    (baseType) => {
      const alreadyExists = sandboxIds.includes(baseType);
      const instanceId = alreadyExists ? `${baseType}#${spawnCounterRef.current++}` : baseType;
      const idx = sandboxIds.length;
      const offset = (idx % 5) * 0.09 - 0.18;
      setSandboxIds((prev) => [...prev, instanceId]);
      setSandboxPositions((p) => ({
        ...p,
        [instanceId]: [offset, 0, idx % 2 === 0 ? 0.04 : -0.1],
      }));
    },
    [sandboxIds]
  );

  const handleRemoveInstrument = useCallback((instanceId) => {
    setSandboxIds((prev) => prev.filter((id) => id !== instanceId));
    setSandboxWires((prev) =>
      prev.filter(
        (w) => !w.from.startsWith(`${instanceId}:`) && !w.to.startsWith(`${instanceId}:`)
      )
    );
    setSelectedTerminal((prev) => (prev && prev.startsWith(`${instanceId}:`) ? null : prev));
  }, []);

  const handleLoadAllShowcase = useCallback(() => {
    const { ids, positions } = buildShowcaseLayout();
    setSandboxIds(ids);
    setSandboxPositions(positions);
    setSandboxWires([]);
    setSelectedTerminal(null);
  }, []);

  const handleClearBench = useCallback(() => {
    setSandboxIds([]);
    setSandboxWires([]);
    setSelectedTerminal(null);
  }, []);

  const validation = useMemo(
    () =>
      validateMontage({
        montage,
        variant,
        wires: trainerWires,
        jumpers,
        strictColors,
      }),
    [montage, variant, trainerWires, jumpers, strictColors]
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
        ch2Invert,
        customCalibres: manualCalibre ? customCalibres : {},
        validation,
      }),
    [montage, variant, trainerWires, jumpers, sourceVoltage, powerOn, decadeR4, decadeR3, theveninOpenCircuit, baseCurrentUa, gbfAmplitudeMv, ch2Invert, manualCalibre, customCalibres, validation]
  );

  const enableManualCalibreWithMaxDefaults = useCallback(() => {
    setCustomCalibres((prev) => ({
      ...buildMaxCalibresForMontage(montage, variant),
      ...prev,
    }));
    setManualCalibre(true);
  }, [montage, variant]);

  const handleToggleManualCalibre = useCallback(() => {
    if (manualCalibre) setManualCalibre(false);
    else enableManualCalibreWithMaxDefaults();
  }, [manualCalibre, enableManualCalibreWithMaxDefaults]);

  const handleTogglePracticeMode = useCallback(() => {
    const next = !practiceMode;
    setPracticeMode(next);
    if (next && !manualCalibre) {
      enableManualCalibreWithMaxDefaults();
    } else if (!next) {
      setManualCalibre(false);
    }
  }, [practiceMode, manualCalibre, enableManualCalibreWithMaxDefaults]);

  const handleSelectCalibre = useCallback((meterId, cal) => {
    setCustomCalibres((prev) => ({ ...prev, [meterId]: cal }));
  }, []);

  const handleVerifyMontage = useCallback(() => {
    setVerificationResult({ ...validation, checkedAt: Date.now() });
    if (!isDesktop) setSidebarOpen(false);
  }, [validation, isDesktop]);

  const handleTogglePower = useCallback(() => {
    if (!powerOn && validation.status === 'danger') {
      setVerificationResult({ ...validation, checkedAt: Date.now() });
      return;
    }
    setPowerOn((prev) => !prev);
  }, [powerOn, validation]);

  const handleTurnPowerOnFromOverlay = useCallback(() => {
    if (sourceVoltage <= 0 && montage.targetVoltage > 0) {
      setSourceVoltage(montage.targetVoltage);
    }
    setPowerOn(true);
  }, [sourceVoltage, montage.targetVoltage]);

  const activeCulpritWireIds =
    activeTab === 'trainer' && verificationResult?.status === 'danger'
      ? verificationResult.culpritWireIds || []
      : [];

  const activeJumperCount = Object.values(jumpers).filter(Boolean).length;
  const focusedMeterStatus = focusedMeterId ? simulation.meterStatuses?.[focusedMeterId] : null;

  return (
    <div className="relative flex w-screen h-dvh overflow-hidden bg-slate-950">
      <main className="relative flex-1 min-w-0 h-full overflow-hidden">
        <TopBar
          activeTab={activeTab}
          onChangeTab={(t) => {
            setActiveTab(t);
            setSelectedTerminal(null);
            setFocusedMeterId(null);
      setShowColorCodeModal(false);
          }}
          montage={montage}
          variant={variant}
          onChangeVariant={handleChangeVariant}
          onOpenSelector={() => setShowEntrySelector(true)}
          cameraMode={cameraMode}
          onChangeCameraMode={setCameraMode}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((o) => !o)}
        />

        <LabScene
          cameraMode={cameraMode}
          cameraFocus={cameraFocus}
          focusedMeterId={activeTab === 'trainer' ? focusedMeterId : null}
          onZoomInstrument={(id) => activeTab === 'trainer' && setFocusedMeterId((prev) => (prev === id ? null : id))}
          interactionMode={interactionMode}
          activeWireColor={activeWireColor}
          showLabels={showLabels}
          activeInstrumentIds={activeInstrumentIds}
          instrumentPositions={activePositions}
          onMoveInstrument={handleMoveInstrument}
          wires={activeWires}
          culpritWireIds={activeCulpritWireIds}
          selectedTerminal={selectedTerminal}
          highlightedTerminals={activeTab === 'trainer' && !practiceMode ? highlightedTerminals : []}
          highlightedJumper={activeTab === 'trainer' && !practiceMode ? highlightedJumper : null}
          onSelectTerminal={handleSelectTerminal}
          hoveredWireId={hoveredWireId}
          onHoverWire={setHoveredWireId}
          onUnplugWire={handleUnplugWire}
          jumpers={jumpers}
          onToggleJumper={handleToggleJumper}
          powerOn={powerOn}
          sourceVoltage={sourceVoltage}
          scopeSettings={scopeSettings}
          ch2Invert={ch2Invert}
          decadeR4={decadeR4}
          decadeR3={decadeR3}
          onChangeDecadeR4={setDecadeR4}
          onChangeDecadeR3={setDecadeR3}
          simulation={
            activeTab === 'trainer'
              ? simulation
              : { breakerTripped: false, needles: {}, overloads: {} }
          }
        />

        {activeTab === 'trainer' && (
          <VerificationOverlay
            result={verificationResult}
            montage={montage}
            wires={trainerWires}
            powerOn={powerOn}
            practiceMode={practiceMode}
            onUnplugWire={handleUnplugWire}
            onTurnPowerOn={handleTurnPowerOnFromOverlay}
            onDismiss={() => setVerificationResult(null)}
          />
        )}

        {activeTab === 'trainer' && focusedMeterId?.startsWith('oscillo_caltek') && !verificationResult && (
          <ScopeZoomHUD
            open={true}
            oscilloscopeData={simulation.oscilloscopeData}
            scopeSettings={scopeSettings}
            onChangeScopeSettings={setScopeSettings}
            ch2Invert={ch2Invert}
            onToggleCh2Invert={() => setCh2Invert((v) => !v)}
            onClose={() => setFocusedMeterId(null)}
          />
        )}

        {activeTab === 'trainer' && focusedMeterStatus && !verificationResult && (
          <MeterZoomHUD
            meterId={focusedMeterId}
            meterStatus={focusedMeterStatus}
            manualCalibre={manualCalibre}
            onSelectCalibre={handleSelectCalibre}
            onEnableManualCalibre={enableManualCalibreWithMaxDefaults}
            onExitZoom={() => setFocusedMeterId(null)}
          />
        )}

        <BottomToolDock
          interactionMode={interactionMode}
          onChangeInteractionMode={handleChangeInteractionMode}
          activeWireColor={activeWireColor}
          onChangeWireColor={handleManualPickWireColor}
          cameraFocus={cameraFocus}
          onChangeCameraFocus={setCameraFocus}
          showLabels={showLabels}
          onToggleLabels={() => setShowLabels((s) => !s)}
          onClearWires={handleClearWires}
          onResetPositions={handleResetPositions}
          onVerifyMontage={activeTab === 'trainer' ? handleVerifyMontage : null}
          wireCount={activeWires.length}
          jumperCount={activeTab === 'trainer' ? activeJumperCount : 0}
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
              sourceVoltage={sourceVoltage}
              onChangeSourceVoltage={setSourceVoltage}
              powerOn={powerOn}
              onTogglePower={handleTogglePower}
              wires={trainerWires}
              hoveredWireId={hoveredWireId}
              onHoverWire={setHoveredWireId}
              onHoverChecklistStep={setHighlightedTerminals}
              onHoverChecklistJumper={setHighlightedJumper}
              onUnplugWire={handleUnplugWire}
              jumpers={jumpers}
              onToggleJumper={handleToggleJumper}
              onAutoWire={handleAutoWire}
              onClearWires={handleClearWires}
              onVerifyMontage={handleVerifyMontage}
              practiceMode={practiceMode}
              onTogglePracticeMode={handleTogglePracticeMode}
              strictColors={strictColors}
              onToggleStrictColors={() => { setStrictColors((s) => !s); setVerificationResult(null); }}
              decadeR4={decadeR4}
              onChangeDecadeR4={setDecadeR4}
              decadeR3={decadeR3}
              onChangeDecadeR3={setDecadeR3}
              theveninOpenCircuit={theveninOpenCircuit}
              onToggleTheveninOpenCircuit={() => setTheveninOpenCircuit((o) => !o)}
              baseCurrentUa={baseCurrentUa}
              onChangeBaseCurrentUa={setBaseCurrentUa}
              gbfAmplitudeMv={gbfAmplitudeMv}
              onChangeGbfAmplitudeMv={setGbfAmplitudeMv}
              onOpenColorCode={() => setShowColorCodeModal(true)}
              manualCalibre={manualCalibre}
              onToggleManualCalibre={handleToggleManualCalibre}
              focusedMeterId={focusedMeterId}
              onFocusMeter={(id) => { setFocusedMeterId(id); if (!isDesktop && id) setSidebarOpen(false); }}
              validation={validation}
              simulation={simulation}
            />
          ) : (
            <SandboxSidebar
              activeInstrumentIds={sandboxIds}
              onSpawnInstrument={handleSpawnInstrument}
              onRemoveInstrument={handleRemoveInstrument}
              onLoadAllShowcase={handleLoadAllShowcase}
              onClearBench={handleClearBench}
              wires={sandboxWires}
              hoveredWireId={hoveredWireId}
              onHoverWire={setHoveredWireId}
              onHoverChecklistStep={setHighlightedTerminals}
              onHoverChecklistJumper={setHighlightedJumper}
              onUnplugWire={handleUnplugWire}
            />
          )}
        </div>
      )}

      <ColorCodeModal open={showColorCodeModal} onClose={() => setShowColorCodeModal(false)} />

      {showEntrySelector && (
        <EntrySelector
          currentMontageId={montageId}
          onSelectMontage={loadMontage}
          onOpenSandbox={handleOpenSandbox}
          onClose={() => setShowEntrySelector(false)}
          canClose={hasPickedOnce}
        />
      )}
    </div>
  );
}
