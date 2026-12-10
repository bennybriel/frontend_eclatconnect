import { DEFAULT_DESCRIPTION, SITE_NAME, SITE_ORIGIN } from './seo';

/* Structured data for the home page: who runs the site and what it is.
   Google uses this for the site name and logo in search results. */
export const HOME_JSONLD = [
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_ORIGIN}/#organization`,
    name: SITE_NAME,
    url: `${SITE_ORIGIN}/`,
    logo: `${SITE_ORIGIN}/icon-512.png`,
    email: 'support@eclatconnect.com',
    areaServed: [
      { '@type': 'City', name: 'Ogbomoso' },
      { '@type': 'CollegeOrUniversity', name: 'Ladoke Akintola University of Technology (LAUTECH)' },
    ],
  },
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_ORIGIN}/#website`,
    name: SITE_NAME,
    alternateName: ['ECLAT CONNECT Ogbomoso', 'ECLAT CONNECT LAUTECH'],
    url: `${SITE_ORIGIN}/`,
    description: DEFAULT_DESCRIPTION,
    inLanguage: 'en-NG',
    publisher: { '@id': `${SITE_ORIGIN}/#organization` },
  },
];
