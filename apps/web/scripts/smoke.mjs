import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
const root=new URL('../',import.meta.url).pathname
const walk=(dir)=>readdirSync(dir).flatMap(name=>{const path=join(dir,name);return statSync(path).isDirectory()?walk(path):[path]})
const files=walk(join(root,'src'))
const astro=files.filter(file=>file.endsWith('.astro'))
const failures=[]
for(const file of astro){const text=readFileSync(file,'utf8');const delimiters=(text.match(/^---$/gm)||[]).length;if(delimiters!==2)failures.push(`${file}: expected 2 frontmatter delimiters, got ${delimiters}`);if(text.includes('\uFFFD'))failures.push(`${file}: U+FFFD detected`)}
const packageText=readFileSync(join(root,'package.json'),'utf8')
for(const legacy of ['@astrojs/react','@react-three/fiber','three','leaflet','vis-timeline','@xyflow/react','@codesandbox/sandpack-react','mermaid'])if(packageText.includes(`\"${legacy}\"`))failures.push(`legacy dependency remains: ${legacy}`)
const all=files.map(file=>readFileSync(file,'utf8')).join('\n')
for(const removed of ['ParticleHero','AtlasMap','SkillTree','TerminalExplorer','vis-timeline'])if(all.includes(removed))failures.push(`legacy symbol remains: ${removed}`)
for(const required of ['苏ICP备2026053988号','prefers-reduced-motion','data-constellation','/api/search'])if(!all.includes(required))failures.push(`required feature missing: ${required}`)
for(const removed of ['hreflang="en"','切换到英文','中 / EN'])if(all.includes(removed))failures.push(`removed language feature remains: ${removed}`)
if(failures.length){console.error(failures.join('\n'));process.exit(1)}
console.log(`SMOKE_OK astro=${astro.length} files=${files.length}`)
