// Builds the visual-direction mockups: docs/design/variants/<a|b|c>/template.html
// -> index.html with Lucide icons inlined ({{icon:name}}). Mockups only.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

for (const v of ['a', 'b', 'c']) {
  const dir = `docs/design/variants/${v}`;
  if (!existsSync(`${dir}/template.html`)) continue;
  const html = readFileSync(`${dir}/template.html`, 'utf8').replace(/\{\{icon:([a-z0-9-]+)\}\}/g, (_, name) =>
    readFileSync(`node_modules/lucide-static/icons/${name}.svg`, 'utf8')
      .replace(/<!--.*?-->/gs, '')
      .replace(/\n\s*/g, ' ')
      .replace('class="lucide', `aria-hidden="true" class="ic lucide`)
      .trim(),
  );
  writeFileSync(`${dir}/index.html`, html);
}
