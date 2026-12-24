/**
 * Single-owner authorization gate for MY LIFE OS.
 *
 * FIRST-TIME SETUP:
 * 1. Run the app and sign in with Google.
 * 2. Copy your Firebase Authentication UID displayed on the setup screen.
 * 3. Replace OWNER_UID below AND in firestore.rules with your exact UID.
 * 4. Redeploy firestore.rules.
 */
export const OWNER_UID_PLACEHOLDER = 'REPLACE_WITH_YOUR_OWNER_UID';

export const OWNER_UID: string = 'Cg3zFbzyqDUgPr8kRJO2I0vASu72';

export function isOwnerConfigured(): boolean {
  return OWNER_UID.trim().length > 0 && OWNER_UID !== OWNER_UID_PLACEHOLDER;
}

export function isAuthorizedOwner(uid: string | null | undefined): boolean {
  if (!isOwnerConfigured() || !uid) return false;
  return uid === OWNER_UID;
}
