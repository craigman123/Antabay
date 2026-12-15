import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, X } from 'lucide-react';
import type { StreetPhoto } from '../../ts/map/streetView';
import MapillaryViewer from '../../ts/MapillaryViewer';

export type StreetViewStatus = 'loading' | 'ready' | 'empty';

type Props = {
  status: StreetViewStatus;
  photos: StreetPhoto[];
  onClose: () => void;
};

function formatDate(timestamp: number | null): string {
  if (timestamp === null) return 'Date unknown';
  return new Date(timestamp).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export default function StreetViewPanel({ status, photos, onClose }: Props) {
  const [index, setIndex] = useState(0);
  const [failedId, setFailedId] = useState<string | null>(null);
  const [viewerFailedId, setViewerFailedId] = useState<string | null>(null);

  useEffect(() => {
    setIndex(0);
    setFailedId(null);
    setViewerFailedId(null);
  }, [photos]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const photo = photos[index] ?? null;

  return createPortal(
    <section className="street-view-panel glass" role="region" aria-label="Street view">
      <header className="street-view-header">
        <div className="street-view-title">
          <strong>Street view</strong>
          <span className="street-view-badge">Experimental</span>
        </div>
        <button
          type="button"
          className="street-view-close glass-subtle"
          aria-label="Close street view"
          onClick={onClose}
        >
          <X size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </header>

      {status === 'loading' && (
        <p className="street-view-message" role="status">Looking for street photos…</p>
      )}

      {status === 'empty' && (
        <p className="street-view-message" role="status">
          No street photos here. Try clicking on a main road.
        </p>
      )}

      {status === 'ready' && photo && (
        <>
          {photos.length > 1 && (
            <div className="street-view-chips" role="group" aria-label="Photo source">
              {photos.map((item, itemIndex) => (
                <button
                  key={item.source}
                  type="button"
                  className={`street-view-chip${itemIndex === index ? ' active' : ''}`}
                  aria-pressed={itemIndex === index}
                  onClick={() => setIndex(itemIndex)}
                >
                  {item.sourceLabel}
                </button>
              ))}
            </div>
          )}

          {failedId === photo.id ? (
            <p className="street-view-message" role="status">
              This photo could not be loaded. Open it on {photo.sourceLabel} instead.
            </p>
          ) : photo.source === 'mapillary' && viewerFailedId !== photo.id ? (
            <MapillaryViewer
              imageId={photo.id}
              onFail={() => setViewerFailedId(photo.id)}
            />
          ) : (
            <img
              className="street-view-image"
              src={photo.imageUrl}
              alt={`Street-level photo from ${photo.sourceLabel}, ${formatDate(photo.capturedAt)}`}
              onError={() => setFailedId(photo.id)}
            />
          )}

          <footer className="street-view-footer">
            <span>
              {photo.sourceLabel} · {formatDate(photo.capturedAt)}
              {photo.isPano ? ' · 360° photo' : ''}
            </span>
            <a href={photo.link} target="_blank" rel="noopener noreferrer">
              Open on {photo.sourceLabel}
              <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
            </a>
            <small>Photo license: {photo.license}. Photos are shared by the community and may be out of date.</small>
          </footer>
        </>
      )}
    </section>,
    document.body,
  );
}