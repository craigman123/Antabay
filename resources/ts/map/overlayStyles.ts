export type FloodRisk = 'low' | 'medium' | 'high';
export type RainLevel = 'none' | 'light' | 'moderate' | 'heavy' | 'intense' | 'unknown';

export function getFloodCircleStyle(risk: FloodRisk, satellite: boolean) {
  const colors = satellite
    ? { low: '#16a34a', medium: '#eab308', high: '#dc2626' }
    : { low: '#16a34a', medium: '#eab308', high: '#dc2626' };
  return {
    radius: 14,
    color: satellite ? '#ffffff' : colors[risk],
    fillColor: colors[risk],
  };
}

export function getRainCircleStyle(level: RainLevel, satellite: boolean) {
  const colors = {
    none: '#93c5fd',
    light: '#60a5fa',
    moderate: '#6366f1',
    heavy: '#7c3aed',
    intense: '#a855f7',
    unknown: '#94a3b8',
  };
  return {
    radius: 18,
    color: satellite ? '#ffffff' : colors[level],
    fillColor: colors[level],
  };
}
