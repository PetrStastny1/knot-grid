/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_PLATFORM?: 'local' | 'crazygames';
  readonly VITE_CRAZYGAMES_LAUNCH?: 'basic' | 'full';
}
