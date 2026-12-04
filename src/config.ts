/** Cloud-save endpoint: a Google Apps Script web app (see server/google-apps-script).
 *  Empty string: the game runs local-only and every cloud control stays hidden. */
const DEPLOYED = '';

export const CLOUD_URL: string = import.meta.env.MODE === 'artifact' ? '' : (import.meta.env.VITE_CLOUD_URL || DEPLOYED);
