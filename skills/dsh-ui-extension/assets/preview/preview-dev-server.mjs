// Copy this and preview-kit.mjs into your plugin's scripts/. Try --demo first.
import { preview, loadClient } from './preview-kit.mjs'

const demo = process.argv.includes('--demo')
const definitions = [
  [1, 'login', ['signed-out', 'captcha', 'error'], 1280],
  [2, 'app', ['empty', 'ready', 'guest'], 1280],
  [3, 'rail', ['none', 'pairing', 'running', 'history'], 390],
  [4, 'settings', ['signed-out', 'signed-in', 'guest'], 768],
  [5, 'toolcard', ['running', 'done', 'error'], 768],
]
// Convention for this template only, NOT a DSH API. Adapt names and props here.
// Each entry renders HTML including its scoped styles, using only synthetic data.
function adapters(client) {
  if (demo) return Object.fromEntries(definitions.map(([,name]) => [name,
    ({state}) => `<main><b>${name} / ${state}</b><p>演示占位 · 尚未接入插件组件</p></main>`]))
  return client.__preview || {}
}
function documentFor(html, dark) {
  if (typeof html !== 'string' || !html.trim()) throw Error('Adapter must return HTML')
  return `<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
  :root{color-scheme:${dark?'dark':'light'};--dsw-alias-bg-base:${dark?'#171717':'#fafafa'};--dsw-alias-label-primary:${dark?'#eee':'#222'}}
  html,body{height:100%;margin:0}body{background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:15px system-ui}main{padding:24px}</style><body>${html}</body></html>`
}
const pages = definitions.flatMap(([type,name,states,width]) => states.map(state => ({
  type, width, path:`/${name}/${state}.html`, label:`${name} · ${state}`,
  note: demo ? '演示占位' : '静态替身',
  render(client,dark) { return documentFor(adapters(client)[name]({state,dark}),dark) },
})))
preview({title:demo?'演示 · 非产品画面':'插件样式预览',pages,
  available:(client,p)=>typeof adapters(client)[p.path.split('/')[1]]==='function',
  ...(demo ? {build:null,source:'scripts',load:()=>({})} : {load:loadClient}),
})
