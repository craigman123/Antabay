export type AboutLink = {
  label: string;
  href: string;
};

export type AboutSection = {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  links?: AboutLink[];
};

export const aboutDisclaimer =
  'Antabay is an estimate, not an official warning.';

export const aboutSections: AboutSection[] = [
  {
    title: 'What Antabay shows',
    paragraphs: [
      'Antabay is a flood estimation and awareness map for Cebu. It combines rain forecasts and area flood levels so people can see where conditions may be risky. For official alerts, follow your local disaster risk reduction office (LDRRMO) and PAGASA.',
    ],
  },
  {
    title: 'Rain data',
    bullets: [
      'Weather forecast data comes from Open-Meteo.com.',
      'The map uses forecast rainfall for the current hour and the next three hours for each mapped rain area.',
      'Rain levels are None below 0.1 mm per hour, Light from 0.1 to below 2.5 mm per hour, Moderate from 2.5 to below 7.5 mm, Heavy from 7.5 to below 15 mm, and Intense at 15 mm or more.',
      'The server fetches new weather data about every 10 minutes. While Rain View is on, the browser checks for newer data about every 5 minutes.',
      'A popup shows how long ago the data was fetched and warns when the data is stale. Missing values remain missing and are shown as no data.',
      'Rain is a forecast estimate, not a measured rainfall report or a flood report. Local rainfall can differ from the forecast.',
    ],
    links: [
      { label: 'Open-Meteo', href: 'https://open-meteo.com/' },
    ],
  },
  {
    title: 'Flood data',
    bullets: [
      'The flood layer uses Low, Watch and Danger values provided for the fixed mapped areas Mabolo, Guadalupe and Talisay.',
      'The app currently provides fixed values for these areas. It does not calculate flood levels from rain thresholds or a different flood model in the code.',
      'The rain-area list is maintained separately in config/rain_areas.php for Cebu City, Mandaue, Lapu-Lapu, Consolacion, Talisay, Minglanilla and Busay hills.',
      'Flood levels are estimates. They are not an official hazard map or warning.',
    ],
  },
  {
    title: 'Map and imagery',
    bullets: [
      'The base map is provided by OpenStreetMap contributors through Leaflet.',
    ],
    links: [
      { label: 'OpenStreetMap copyright', href: 'https://www.openstreetmap.org/copyright' },
      { label: 'Leaflet', href: 'https://leafletjs.com/' },
    ],
  },
  {
    title: 'Location',
    paragraphs: [
      'The Locate me button uses your browser location only after you press it. Your position stays in your browser. It is not sent to Antabay, saved or included in a request.',
    ],
  },
  {
    title: 'Built with',
    paragraphs: [
      'Laravel, React, TypeScript, Leaflet, Lucide icons, Supabase PostgreSQL, Render and cron-job.org.',
    ],
  },
];

export const aboutContentText = [
  aboutDisclaimer,
  ...aboutSections.flatMap((section) => [
    section.title,
    ...(section.paragraphs ?? []),
    ...(section.bullets ?? []),
  ]),
].join('\n');
