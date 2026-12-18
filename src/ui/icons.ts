// Lucide icons (ISC), inlined at build time.
import amphora from 'lucide-static/icons/amphora.svg?raw';
import keyRound from 'lucide-static/icons/key-round.svg?raw';
import compass from 'lucide-static/icons/compass.svg?raw';
import crown from 'lucide-static/icons/crown.svg?raw';
import scrollText from 'lucide-static/icons/scroll-text.svg?raw';
import gem from 'lucide-static/icons/gem.svg?raw';
import shield from 'lucide-static/icons/shield.svg?raw';
import hourglass from 'lucide-static/icons/hourglass.svg?raw';
import sun from 'lucide-static/icons/sun.svg?raw';
import moonStar from 'lucide-static/icons/moon-star.svg?raw';
import feather from 'lucide-static/icons/feather.svg?raw';
import eye from 'lucide-static/icons/eye.svg?raw';
import castle from 'lucide-static/icons/castle.svg?raw';
import flame from 'lucide-static/icons/flame.svg?raw';
import sparkles from 'lucide-static/icons/sparkles.svg?raw';
import medal from 'lucide-static/icons/medal.svg?raw';
import trophy from 'lucide-static/icons/trophy.svg?raw';
import lightbulb from 'lucide-static/icons/lightbulb.svg?raw';
import undo2 from 'lucide-static/icons/undo-2.svg?raw';
import x from 'lucide-static/icons/x.svg?raw';
import circleDot from 'lucide-static/icons/circle-dot.svg?raw';
import settings from 'lucide-static/icons/settings.svg?raw';
import chevronLeft from 'lucide-static/icons/chevron-left.svg?raw';
import chevronRight from 'lucide-static/icons/chevron-right.svg?raw';
import lock from 'lucide-static/icons/lock.svg?raw';
import map from 'lucide-static/icons/map.svg?raw';
import play from 'lucide-static/icons/play.svg?raw';
import volume2 from 'lucide-static/icons/volume-2.svg?raw';
import coins from 'lucide-static/icons/coins.svg?raw';
import diamond from 'lucide-static/icons/diamond.svg?raw';
import check from 'lucide-static/icons/check.svg?raw';
import rotateCcw from 'lucide-static/icons/rotate-ccw.svg?raw';
import keyboard from 'lucide-static/icons/keyboard.svg?raw';
import copy from 'lucide-static/icons/copy.svg?raw';
import sparkle from 'lucide-static/icons/sparkle.svg?raw';
import film from 'lucide-static/icons/film.svg?raw';
import circle from 'lucide-static/icons/circle.svg?raw';
import hand from 'lucide-static/icons/pointer.svg?raw';

const icons: Record<string, string> = {
  'amphora': amphora,
  'key-round': keyRound,
  'compass': compass,
  'crown': crown,
  'scroll-text': scrollText,
  'gem': gem,
  'shield': shield,
  'hourglass': hourglass,
  'sun': sun,
  'moon-star': moonStar,
  'feather': feather,
  'eye': eye,
  'castle': castle,
  'flame': flame,
  'sparkles': sparkles,
  'medal': medal,
  'trophy': trophy,
  'lightbulb': lightbulb,
  'undo-2': undo2,
  'x': x,
  'circle-dot': circleDot,
  'settings': settings,
  'chevron-left': chevronLeft,
  'chevron-right': chevronRight,
  'lock': lock,
  'map': map,
  'play': play,
  'volume-2': volume2,
  'coins': coins,
  'diamond': diamond,
  'check': check,
  'rotate-ccw': rotateCcw,
  'keyboard': keyboard,
  'film': film,
  copy,
  sparkle,
  circle,
  'pointer': hand,
};

export function icon(name: string, className = 'ic'): string {
  const svg = icons[name] ?? icons.diamond;
  return svg.replace(/<!--.*?-->\s*/, '').replace('<svg', `<svg aria-hidden="true" focusable="false" class="${className}"`).replace(/class="lucide[^"]*"/, '');
}
