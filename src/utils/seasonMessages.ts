import type { SeasonKey } from './season';

/* The words for each celebration, in one place: the home banner, the greeting inside the app and
   the ready-made broadcast in Admin. The emails in email-templates/build.py say the same. */

interface SeasonWords {
  /** Followed by the person's first name when they are signed in */
  greeting: string;
  bannerText: string;
  /** The short message that opens on the screen, one entry per paragraph */
  popup: string[];
  /** The full message for the broadcast and email, one entry per paragraph */
  message: string[];
  /** Subject of the email / title of the broadcast */
  subject: string;
}

export const SEASON_WORDS: Record<SeasonKey, SeasonWords> = {
  christmas: {
    greeting: 'Merry Christmas',
    bannerText: 'Thank you for buying, selling and hiring with us. We value you.',
    popup: [
      'We wish you and your family a joyful Christmas.',
      'Every time you buy from a local shop, hire an artisan or serve a customer here, you help someone around LAUTECH and Ogbomoso to grow. We value you, and we are glad you are with us.',
    ],
    subject: 'Merry Christmas from all of us at ECLAT CONNECT',
    message: [
      'From all of us at ECLAT CONNECT, we wish you and your family a joyful Christmas.',
      'Thank you for being part of our community. Every time you buy from a local shop, hire an artisan, answer a customer or share the app with a friend, you help someone around LAUTECH and Ogbomoso to grow. We value you, and we do not take it for granted.',
      'As you celebrate, ECLAT CONNECT is here for you. Find food, fashion, gifts and trusted hands near you, or list what you offer so customers can find you.',
      'Have a peaceful and happy Christmas.',
    ],
  },
  'new-year': {
    greeting: 'Happy New Year',
    bannerText: 'Thank you for being with us. Let us grow together in 2027.',
    popup: [
      'We wish you good health, peace and progress in 2027.',
      'Thank you for the trust you gave us in 2026. May your business find more customers, and may you always find the right person for the job. We value you.',
    ],
    subject: 'Happy New Year 2027 from ECLAT CONNECT',
    message: [
      'Happy New Year from all of us at ECLAT CONNECT.',
      'Thank you for the trust you gave us in 2026. You bought, sold, hired and told your friends about us, and that is why our community keeps growing. We value you.',
      'We wish you good health, peace and progress in 2027. May your business find more customers, and may you always find the right person for the job.',
      'Keep using ECLAT CONNECT this year. Whatever you need, or whatever you offer, start here.',
    ],
  },
};

const SIGN_OFF = 'With love,\nThe ECLAT CONNECT Team';

/** The message as plain text, for a broadcast that goes to everyone (so it carries no name) */
export const seasonBroadcast = (key: SeasonKey) => ({
  title: SEASON_WORDS[key].subject,
  message: ['Dear ECLAT CONNECT family,', ...SEASON_WORDS[key].message, SIGN_OFF].join('\n\n'),
});
