import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  DEFAULT_ARTICULATOR_PARAMS,
  computeArchBiometrics,
  createEmptyToothEditState,
  createSyntheticCalibrationCase,
  segmentArchTeeth,
} from '@/core';
import { Odontogram28 } from '@/components/Odontogram28';
import { CaseDossierPanel } from '@/components/CaseDossierPanel';
import { ToothEditorPanel } from '@/components/ToothEditorPanel';
import { ArticulatorOcclusogramPanel } from '@/components/ArticulatorOcclusogramPanel';

describe('Clinical UI component integration tests', () => {
  it('renders 28-FDI Odontogram, highlights edentulous #44, and fires selection callback', () => {
    const edent = createSyntheticCalibrationCase({ missingFdis: [44] });
    const upperSeg = segmentArchTeeth(edent.upperMesh!, 'upper');
    const lowerSeg = segmentArchTeeth(edent.lowerMesh!, 'lower');
    const onSelect = vi.fn();

    render(
      <Odontogram28
        upperSeg={upperSeg}
        lowerSeg={lowerSeg}
        editState={createEmptyToothEditState()}
        selectedFdi={11}
        locale="en"
        onSelectFdi={onSelect}
      />,
    );

    const btn44 = screen.getByRole('button', { name: '44' });
    expect(btn44.getAttribute('title')).toContain('Edentulous');
    fireEvent.click(btn44);
    expect(onSelect).toHaveBeenCalledWith(44);
  });

  it('masks PHI by default in CaseDossierPanel and reveals raw XML only when toggled off', () => {
    const base = createSyntheticCalibrationCase();
    const realLikeCase = {
      ...base,
      metadata: {
        ...base.metadata,
        patientName: 'Secret Patient',
        doctorName: 'Dr. Secret',
        clinicName: 'Private Dental Clinic',
        rawXml: '<Order><PatientName>Secret Patient</PatientName></Order>',
      },
    };
    const bio = computeArchBiometrics(base.upperMesh, base.lowerMesh);
    const onToggle = vi.fn();

    const { rerender } = render(
      <CaseDossierPanel
        activeCase={realLikeCase}
        biometrics={bio}
        phiMaskEnabled={true}
        locale="en"
        onPhiMaskChange={onToggle}
      />,
    );

    expect(screen.queryByText('Secret Patient')).not.toBeInTheDocument();
    expect(screen.getByText(/ZERO-PHI MASKED/)).toBeInTheDocument();

    rerender(
      <CaseDossierPanel
        activeCase={realLikeCase}
        biometrics={bio}
        phiMaskEnabled={false}
        locale="en"
        onPhiMaskChange={onToggle}
      />,
    );
    expect(screen.getByText('Secret Patient')).toBeInTheDocument();
  });

  it('triggers extract and library prosthetic placement actions in ToothEditorPanel', () => {
    const syn = createSyntheticCalibrationCase();
    const upperSeg = segmentArchTeeth(syn.upperMesh!, 'upper');
    const lowerSeg = segmentArchTeeth(syn.lowerMesh!, 'lower');
    const onDelete = vi.fn();
    const onPlace = vi.fn();

    render(
      <ToothEditorPanel
        editMode={true}
        selectedFdi={11}
        upperSeg={upperSeg}
        lowerSeg={lowerSeg}
        editState={createEmptyToothEditState()}
        canUndo={false}
        canRedo={false}
        hasClipboard={false}
        locale="en"
        onEditModeChange={vi.fn()}
        onUpdateTransform={vi.fn()}
        onDeleteTooth={onDelete}
        onRestoreTooth={vi.fn()}
        onCopyTooth={vi.fn()}
        onPasteTooth={vi.fn()}
        onUndo={vi.fn()}
        onRedo={vi.fn()}
        onPlaceProsthetic={onPlace}
        onRemoveProsthetic={vi.fn()}
        onExportStl={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Extract/i }));
    expect(onDelete).toHaveBeenCalledWith(11);

    fireEvent.click(screen.getByRole('button', { name: /Place Library Tooth/i }));
    expect(onPlace).toHaveBeenCalledWith(
      11,
      expect.objectContaining({ emergenceProfile: 'anatomic' }),
    );
  });

  it('switches articulator modes and toggles playback in ArticulatorOcclusogramPanel', () => {
    const onChange = vi.fn();
    render(
      <ArticulatorOcclusogramPanel
        articulator={DEFAULT_ARTICULATOR_PARAMS}
        occlusogramEnabled={false}
        occlusogramRangeMm={2.0}
        occlusogram={null}
        locale="en"
        onArticulatorChange={onChange}
        onResetPose={vi.fn()}
        onOcclusogramEnabledChange={vi.fn()}
        onOcclusogramRangeChange={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Play/i }));
    expect(onChange).toHaveBeenCalledWith({ playing: true });
  });
});
