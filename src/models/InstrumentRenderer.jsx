import React from 'react';

import ModuleMCM1 from './ModuleMCM1.jsx';
import ModuleMCM3 from './ModuleMCM3.jsx';
import PlatineTransistor from './PlatineTransistor.jsx';
import AlimPS1PSU from './AlimPS1PSU.jsx';
import AlimVoltcraftPS302A from './AlimVoltcraftPS302A.jsx';
import GbfGFG8015G from './GbfGFG8015G.jsx';
import OscilloscopeCaltek from './OscilloscopeCaltek.jsx';
import MultimeterPhywe from './MultimeterPhywe.jsx';
import VoltmeterGanzPDV from './VoltmeterGanzPDV.jsx';
import GalvanometerJinling from './GalvanometerJinling.jsx';
import DecadeBoxPSY from './DecadeBoxPSY.jsx';

/**
 * Dynamic 3D instrument renderer for ALL 11 Hero USTHB TP ELN Instruments.
 */
export default function InstrumentRenderer({
  instanceId,
  selectedTerminal,
  highlightedTerminals = [],
  highlightedJumper = null,
  culpritJumperIds = [],
  onSelectTerminal,
  onHoverTerminal,
  showLabels,
  showCurrentFlow = false,
  jumpers = {},
  onToggleJumper,
  powerOn = false,
  sourceVoltage = 12,
  baseCurrentUa = 45,
  gbfAmplitudeMv = 20,
  montageId = '',
  decadeR4 = 2,
  decadeR3 = 8,
  onChangeDecadeR4,
  onChangeDecadeR3,
  scopeSettings,
  ch2Invert = false,
  simulation,
  wires = [],
  onZoomInstrument,
}) {
  const baseType = instanceId.split('#')[0];
  const needleVal = simulation?.needles?.[instanceId] ?? 0;
  const simulationActive = Boolean(simulation?.active);
  const meterInfo = simulation?.meterStatuses?.[instanceId];
  const meterCalibre = meterInfo?.calibre;
  const meterOverloaded = Boolean(simulation?.overloads?.[instanceId] || meterInfo?.status === 'overload');

  const commonProps = {
    instrumentId: instanceId,
    selectedTerminal,
    highlightedTerminals,
    onSelectTerminal,
    onHoverTerminal,
    showLabels,
    onZoomInstrument,
  };

  switch (baseType) {
    case 'module_mcm1':
      return (
        <ModuleMCM1
          {...commonProps}
          jumpers={jumpers}
          highlightedJumper={highlightedJumper}
          culpritJumperIds={culpritJumperIds}
          onToggleJumper={onToggleJumper}
          powerOn={powerOn}
          simulationActive={simulationActive}
          wires={wires}
          showCurrentFlow={showCurrentFlow}
          montageId={montageId}
        />
      );
    case 'module_mcm3':
      return (
        <ModuleMCM3
          {...commonProps}
          jumpers={jumpers}
          highlightedJumper={highlightedJumper}
          culpritJumperIds={culpritJumperIds}
          onToggleJumper={onToggleJumper}
          powerOn={powerOn}
          simulationActive={simulationActive}
          wires={wires}
          showCurrentFlow={showCurrentFlow}
          montageId={montageId}
        />
      );
    case 'platine_transistor':
      return (
        <PlatineTransistor
          {...commonProps}
          baseCurrentUa={baseCurrentUa}
          powerOn={powerOn}
          simulationActive={simulationActive}
          wires={wires}
          showCurrentFlow={showCurrentFlow}
          montageId={montageId}
        />
      );
    case 'alim_ps1_psu':
      return <AlimPS1PSU {...commonProps} sourceVoltage={sourceVoltage} powerOn={powerOn} />;
    case 'alim_voltcraft':
      return <AlimVoltcraftPS302A {...commonProps} voltage={sourceVoltage} powerOn={powerOn} />;
    case 'gbf_gfg8015g':
      return (
        <GbfGFG8015G
          {...commonProps}
          powerOn={powerOn}
          sourceVoltage={sourceVoltage}
          gbfAmplitudeMv={gbfAmplitudeMv}
          montageId={montageId}
        />
      );
    case 'oscillo_caltek':
      return (
        <OscilloscopeCaltek
          {...commonProps}
          oscilloscopeData={simulation?.oscilloscopeData}
          scopeSettings={scopeSettings}
          ch2Invert={ch2Invert}
          powerOn={powerOn}
        />
      );
    case 'multimeter_phywe_a':
      return (
        <MultimeterPhywe
          {...commonProps}
          isVoltmeter={false}
          needleValue={needleVal}
          calibre={meterCalibre}
          overloaded={meterOverloaded}
        />
      );
    case 'multimeter_phywe_v':
      return (
        <MultimeterPhywe
          {...commonProps}
          isVoltmeter={true}
          needleValue={needleVal}
          calibre={meterCalibre}
          overloaded={meterOverloaded}
        />
      );
    case 'voltmeter':
      return (
        <VoltmeterGanzPDV
          {...commonProps}
          needleValue={needleVal}
          calibre={meterCalibre}
          overloaded={meterOverloaded}
        />
      );
    case 'galvano_jinling':
      return (
        <GalvanometerJinling
          {...commonProps}
          needleValue={needleVal}
          calibre={meterCalibre}
          overloaded={meterOverloaded}
        />
      );
    case 'decade_psy_r4':
      return (
        <DecadeBoxPSY
          {...commonProps}
          isR4={true}
          dialValue={decadeR4}
          onStepDial={onChangeDecadeR4}
        />
      );
    case 'decade_psy_r3':
      return (
        <DecadeBoxPSY
          {...commonProps}
          isR4={false}
          dialValue={decadeR3}
          onStepDial={onChangeDecadeR3}
        />
      );
    default:
      return null;
  }
}
