import './styles/tokens.css';
import './styles/app.css';
import { createAudio } from './game/feedback/audio.ts';
import { openSave } from './game/storage/save.ts';
import { createPlatform } from './platform/index.ts';
import { startApp } from './ui/app.ts';

/** Development and preview only: a visible stand-in for a portal ad. */
function showFakeAd(kind: 'rewarded' | 'midgame'): Promise<void> {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'fake-ad';
    el.dataset.kind = kind;
    el.textContent = 'Ad';
    document.body.append(el);
    window.setTimeout(() => {
      el.remove();
      resolve();
    }, 900);
  });
}

async function boot() {
  const platform = createPlatform(showFakeAd);
  platform.loadingStarted();
  await platform.init();
  const root = document.getElementById('app')!;
  root.replaceChildren();
  const backdrop = document.createElement('div');
  backdrop.className = 'temple';
  backdrop.setAttribute('aria-hidden', 'true');
  backdrop.innerHTML = '<i class="pillar l"></i><i class="pillar r"></i><i class="glow"></i>' + '<b></b>'.repeat(14);
  root.append(backdrop);
  startApp({ root, platform, save: openSave(platform.store), audio: createAudio(), now: () => Date.now() });
  platform.loadingFinished();
}

void boot();
