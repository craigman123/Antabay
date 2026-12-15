import { isStreetViewAvailable } from '../../ts/map/streetView';
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Box, Camera, Globe, Layers, Map as MapIcon, Satellite } from 'lucide-react';
import type { MapModeId } from '../../ts/map/mapModes';

type Props = {
  mapMode: MapModeId;
  satelliteTerrain: boolean;
  onModeChange: (mode: MapModeId) => void;
  onSatelliteTerrainChange: (value: boolean) => void;
  streetViewOn: boolean;
  onStreetViewChange: (value: boolean) => void;
};

const options = [
  { key: '2d-view', label: '2D View', Icon: MapIcon, mode: 'streets', terrain: null },
  { key: '2d-satellite', label: '2D Satellite', Icon: Satellite, mode: 'satellite', terrain: null },
  { key: '3d-view', label: '3D View', Icon: Box, mode: '3d', terrain: false },
  { key: '3d-satellite', label: '3D Satellite', Icon: Globe, mode: '3d', terrain: true },
] as const;

export default function MapLayersButton({
  mapMode,
  satelliteTerrain,
  onModeChange,
  onSatelliteTerrainChange,
  streetViewOn,
  onStreetViewChange,
}: Props) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const choose = (option: (typeof options)[number]) => {
    onModeChange(option.mode);
    if (option.terrain !== null) onSatelliteTerrainChange(option.terrain);
    setOpen(false);
    buttonRef.current?.focus();
  };

  return createPortal(
    <>
      <button
        ref={buttonRef}
        type="button"
        className="map-layers-button glass-subtle"
        aria-label="Map layers"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        <Layers size={20} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {open && (
        <div
          ref={panelRef}
          id={panelId}
          role="dialog"
          aria-label="Map layers"
          className="map-layers-panel glass"
        >
          {options.map((option) => {
            const active = option.mode === mapMode
              && (option.terrain === null || option.terrain === satelliteTerrain);
            return (
              <button
                key={option.key}
                type="button"
                className={`map-layers-option${active ? ' active' : ''}`}
                aria-pressed={active}
                onClick={() => choose(option)}
              >
                <option.Icon size={22} strokeWidth={1.75} aria-hidden="true" />
                <span>{option.label}</span>
              </button>
            );
          })}
          {isStreetViewAvailable() && (
            <>
              <hr className="map-layers-divider" />
              <button
                type="button"
                className={`map-layers-option map-layers-option-wide${streetViewOn ? ' active' : ''}`}
                aria-pressed={streetViewOn}
                onClick={() => {
                  console.log('street view click, currently', streetViewOn);
                  onStreetViewChange(!streetViewOn);
                }}
              >
                <Camera size={22} strokeWidth={1.75} aria-hidden="true" />
                <span>Street view <p className="mute">(experimental)</p></span>
              </button>
            </>
          )}
        </div>
      )}
    </>,
    document.body,
  );
}