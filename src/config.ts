/** Cloud-save endpoint: a Google Apps Script web app (see server/google-apps-script).
 *  Empty string: the game runs local-only and every cloud control stays hidden. */
const DEPLOYED = 'https://script.google.com/macros/s/AKfycbz7sftP8AUz7u7iga9Bw9XVxuopOdNOOpp1CGuOwOsIpR0E7g5pZ7_WeaTTQ4FoDFV2Dw/exec';

export const CLOUD_URL: string = import.meta.env.MODE === 'artifact' ? '' : (import.meta.env.VITE_CLOUD_URL || DEPLOYED);
