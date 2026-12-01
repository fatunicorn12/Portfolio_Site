/** Site-wide values used by the XP desktop. */

export const OWNER_NAME = 'Will Blodgett';
export const OWNER_ROLE = 'Full-Stack, Game, and Web App Developer';
export const EMAIL = 'willrblodgett@gmail.com';
export const GITHUB_URL = 'https://github.com/fatunicorn12';
export const LINKEDIN_URL = 'https://www.linkedin.com/in/will-blodgett-wow/';
export const RESUME_URL = '/resume.pdf';
export const RESUME_DOWNLOAD_NAME = 'Will_Blodgett_Resume.pdf';

/**
 * Desktop wallpaper, served from public/. If the file is missing, the
 * desktop falls back to XP's solid default blue.
 */
export const WALLPAPER_URL = '/wallpaper.webp';

/** Windows the desktop knows how to open. */
export type AppId = 'welcome' | 'about' | 'projects' | 'skills' | 'resume' | 'contact' | 'recycle';

export interface DesktopActions {
  open: (id: AppId) => void;
  openProject: (index: number) => void;
  close: (windowId: string) => void;
  openExternal: (url: string) => void;
  switchToTerminal: () => void;
}
