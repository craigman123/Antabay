import { useEffect, useRef } from 'react';
import 'mapillary-js/dist/mapillary.css';
import { MAPILLARY_TOKEN } from './map/streetView';

type Props = {
  imageId: string;
  onFail: () => void;
};

export default function MapillaryViewer({ imageId, onFail }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<any>(null);
  const failRef = useRef(onFail);
  failRef.current = onFail;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let disposed = false;
    let observer: ResizeObserver | null = null;

    import('mapillary-js')
      .then(({ Viewer }) => {
        if (disposed) return;
        try {
          viewerRef.current = new Viewer({
            accessToken: MAPILLARY_TOKEN,
            container,
            imageId,
            component: {
              cache: { depth: { spherical: 2, sequence: 4, step: 3, turn: 1 } },
            },
          });
          // temporary, for checking in the Console
          (window as any).__viewer = viewerRef.current;
          observer = new ResizeObserver(() => {
            try {
              viewerRef.current?.resize();
            } catch {
              // viewer was already removed
            }
          });
          observer.observe(container);
        } catch (error) {
          console.warn('Mapillary viewer failed', error);
          failRef.current();
        }
      })
      .catch((error) => {
        console.warn('Mapillary-js failed to load', error);
        if (!disposed) failRef.current();
      });

    return () => {
      disposed = true;
      observer?.disconnect();
      try {
        viewerRef.current?.remove();
      } catch {
        // viewer was already gone
      }
      viewerRef.current = null;
    };
  }, []);

  useEffect(() => {
    viewerRef.current?.moveTo(imageId).catch(() => {});
  }, [imageId]);

  return <div ref={containerRef} className="street-view-viewer" />;
}