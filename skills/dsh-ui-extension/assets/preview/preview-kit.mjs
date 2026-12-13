// Copy into scripts/. Local, trusted SSR fixtures only; no DSH or browser dependencies.
import { createServer } from 'node:http'
import { watch, mkdirSync, readFileSync, statSync, globSync } from 'node:fs'
import { execFileSync, execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { runInThisContext } from 'node:vm'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const labels = ['登录与门禁','主面板','侧栏','插件设置','工具卡片','宿主原生页']
const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export function loadClient(file = 'lib/client.js') {
  const path = join(root, file)
  let client
  globalThis.window = { __ModuleLoader__: { load({ factory }) { client = factory(createRequire(path)) } } }
  runInThisContext(readFileSync(path, 'utf8'), { filename: path })
  if (!client) throw Error('No static client factory: ' + file)
  return client
}

function dashboard(title, pages) {
  const groups = labels.map((name,i) => {
    const items = pages.filter(p => p.type === i+1).map(p => `<option value="${p.path}" data-dark="${p.dark?1:0}" data-width="${p.width || 0}">${escape(p.label)}</option>`).join('')
    return items ? `<optgroup label="${name}">${items}</optgroup>` : ''
  }).join('')
  return `<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)}</title>
<style>*{box-sizing:border-box}body{margin:0;display:flex;flex-direction:column;height:100dvh;color:#233833;background:#e5ebe8;font:14px system-ui}header{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 16px;background:#fff;border-bottom:1px solid #b6c8bf}strong{margin-right:auto}select{max-width:100%;font:inherit;color:inherit;border:1px solid #98aaa0;border-radius:5px;padding:6px;background:white}a{color:#08634f}main{overflow:auto;flex:1;background:radial-gradient(#bdcdc5 1px,transparent 1px) 0 0/12px 12px}iframe{display:block;border:none;height:100%;margin:auto;background:white;box-shadow:0 0 0 1px #b6c8bf}footer{padding:6px 16px;font-size:12px;background:white}</style>
<header><strong>${escape(title)}</strong><select aria-label="页面与状态" id="page">${groups}</select><select aria-label="主题" id="theme"><option value="0">浅色</option><option value="1">深色</option></select><select aria-label="视口" id="width"><option value="auto">推荐宽度</option><option value="0">自适应</option><option>320</option><option>390</option><option>768</option><option>1280</option></select><a id="open" target="_blank" rel="noopener">单独查看</a><a href="/surfaces.html">覆盖范围</a></header><main><iframe title="组件预览"></iframe></main><footer>静态样式预览 · 不连接账号或宿主 · 原生页面不可渲染</footer>
<script>const [page,theme,width]=document.querySelectorAll('select'), frame=document.querySelector('iframe'), params=new URLSearchParams(location.search);
for(const control of [page,theme,width]){if([...control.options].some(x=>x.value===params.get(control.id)))control.value=params.get(control.id);control.onchange=update}
function update(event){if(!page.value)return;if(event?.target===page||(!event&&!params.has('theme')))theme.value=page.selectedOptions[0].dataset.dark;const w=Number(width.value==='auto'?page.selectedOptions[0].dataset.width:width.value);frame.style.width=w?w+'px':'100%';const path=page.value+'?dark='+theme.value;if(frame.getAttribute('src')!==path)frame.src=path;document.querySelector('#open').href=path;history.replaceState(null,'','?'+new URLSearchParams({page:page.value,theme:theme.value,width:width.value}))}update()</script></html>`
}

export function preview({title, pages: candidates, available = () => true, load = loadClient, build = 'scripts/build-client.mjs', source = 'src-client', extraWatch = []}) {
  const port = Number(process.argv.find(a=>a.startsWith('--port='))?.split('=')[1] || process.env.PREVIEW_PORT || 5199)
  const origin = `http://127.0.0.1:${port}`
  let version=0, builtAt, timer, failure=''
  function rebuild(){
    try {
      if(build) execFileSync(process.execPath,[join(root,build)],{cwd:root,stdio:'inherit'})
      const client = load()
      if (!client) throw Error('Missing preview exports')
      failure=''; builtAt=new Date().toISOString(); console.log('[preview] version',++version)
      return client
    } catch(e){failure=e.message;console.error(e)}
  }
  const client = rebuild()
  if (failure) throw Error(failure)
  const pages = candidates.filter(p => available(client,p))
  if (!pages.length) throw Error('No preview adapters; configure adapters() or try --demo')
  const routes = new Map()
  for (const p of pages) {
    if (!/^[\/][a-zA-Z0-9_/-]+\.html$/.test(p.path) || routes.has(p.path) || p.path==='/surfaces.html' || ![1,2,3,4,5].includes(p.type)) throw Error('Invalid preview route: '+p.path)
    routes.set(p.path,p)
  }
  const index = dashboard(title,pages)
  const coverage = '<!doctype html><meta charset="utf-8"><title>覆盖范围</title><style>body{font:15px/1.7 system-ui;margin:2rem;max-width:60rem}a{color:#09664f}</style><a href="/">返回预览</a>'+labels.map((name,i)=>`<h2>类${i+1} · ${name}</h2>`+(i===5?'不可渲染：设置主页、插件列表及原生会话帧须在目标 GUI 验收。':pages.filter(p=>p.type===i+1).map(p=>`<div>${escape(p.label)} · <a href="${p.path}?dark=0">浅色</a> / <a href="${p.path}?dark=1">深色</a> ${escape(p.note||'')}</div>`).join('') || '未接入')).join('')
  const watchers=[source,...extraWatch].map(dir=>watch(join(root,dir),{recursive:true},(_,file)=>{
    if(file && !/\.(?:[cm]?[jt]sx?|css|json)$/.test(file))return
    clearTimeout(timer);timer=setTimeout(rebuild,250)
  }))
  const server=createServer((req,res)=>{
    const send=(code,text,mime='text/html')=>{res.writeHead(code,{'content-type':mime+'; charset=utf-8','cache-control':'no-store','content-security-policy':"default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-src 'self'; form-action 'none'; frame-ancestors 'self'"});res.end(text)}
    try {
      const url=new URL(req.url,origin), path=url.pathname
      if(path==='/__version')return send(200,JSON.stringify({version,builtAt,failure}),'application/json')
      if(path==='/__reload.js')return send(200,`const current=${version};setInterval(async()=>{try{const v=await (await fetch('/__version')).json();if(v.failure){document.title='构建失败 · 请看终端'}else if(v.version!==current)location.reload()}catch{}},600)`,'text/javascript')
      if(path==='/surfaces.html')return send(200,coverage)
      if(path==='/')return send(200,index)
      const p=routes.get(path)
      if(!p)return send(404,'not found','text/plain')
      if(failure)return send(500,'构建失败，请查看终端<script src="/__reload.js"></script>')
      const dark=url.searchParams.has('dark')?url.searchParams.get('dark')==='1':!!p.dark
      const html=p.render(load(),dark,url.searchParams)
      if(!html?.trim())throw Error('Empty preview: '+path)
      const tail = process.argv.includes('--shots')
        ? '<style>*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}</style>'
        : '<script src="/__reload.js"></script>'
      send(200,html+tail)
    } catch(e){send(500,e.message,'text/plain')}
  })
  server.listen(port,'127.0.0.1',async()=>{
    console.log('[preview]',origin)
    if(!process.argv.includes('--shots'))return
    try {
      const browser=process.env.CHROME_PATH || (process.platform==='win32'
        ? globSync('ms-playwright/chromium_headless_shell-*/chrome-headless-shell-win64/chrome-headless-shell.exe',{cwd:process.env.LOCALAPPDATA}).sort().map(p=>join(process.env.LOCALAPPDATA,p)).at(-1) || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
        : 'google-chrome')
      const out=join(root,'.preview',String(Date.now()));mkdirSync(out,{recursive:true})
      const batch=pages.filter(p=>!process.env.PREVIEW_FILTER||p.path.includes(process.env.PREVIEW_FILTER))
      if(!batch.length)throw Error('No matching pages')
      for(const p of batch)for(const dark of [0,1]){
        const url=origin+p.path+'?dark='+dark, width=p.width||1280
        if(!(await fetch(url)).ok)throw Error('Render failed: '+url)
        const file=join(out,p.path.slice(1,-5).replaceAll('/','__')+'-'+width+'-'+(dark?'dark':'light')+'.png')
        await promisify(execFile)(browser,['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--hide-scrollbars','--virtual-time-budget=500',`--window-size=${width},900`,'--screenshot='+file,url],{timeout:30000})
        console.log(file,statSync(file).size)
      }
    }catch(e){console.error(e.message);process.exitCode=1}finally{stop()}
  })
  function stop(){clearTimeout(timer);watchers.forEach(w=>w.close());server.close()}
  process.once('SIGINT',stop);process.once('SIGTERM',stop)
  return server
}
