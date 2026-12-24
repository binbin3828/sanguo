// Run with Node and esbuild available. The exported file has no external dependencies.
const fs=require('node:fs'),path=require('node:path'),esbuild=require('esbuild')
const root=path.resolve(__dirname,'../../../..')
const src=file=>path.resolve(__dirname,file)
const out=path.resolve(process.argv[2]||src('index.html'))
const asset=(name)=>{
  const types={'.woff2':'font/woff2','.webp':'image/webp','.svg':'image/svg+xml'}
  return 'url(data:'+types[path.extname(name)]+';base64,'+fs.readFileSync(src(name)).toString('base64')+')'
}
async function build(){
  const xml=fs.readFileSync(path.join(root,'data/dat.xml'),'utf8')
  // Only replace the XML transport in memory. The production catalog parser is unchanged.
  const built=await esbuild.build({
    entryPoints:[src('app.js')],bundle:true,metafile:true,write:false,platform:'browser',format:'iife',charset:'utf8',minify:true,target:'es2021',
    plugins:[{name:'offline',setup(b){
      b.onLoad({filter:/GameData\.js$/},({path})=>{
        const text=fs.readFileSync(path,'utf8')
        const key="await fetch('./data/dat.xml')"
        if(!text.includes(key))throw Error('Check catalog loader')
        return {contents:text.replace(key,()=>'({ok:true,text:()=>'+JSON.stringify(xml)+'})'),loader:'js'}
      })
    }}]
  })
  if(Object.keys(built.metafile.inputs).some(k=>/SaveStore|src\/main\.js/.test(k)))throw Error('Prototype must stay isolated')
  const script=built.outputFiles[0].text.replace(/<\/script/ig,'<\\/script')
  let css=fs.readFileSync(src('prototype.css'),'utf8').replace(/url\((\.\.?\/[^)]+)\)/g,(_,p)=>asset(p))
  for(const name of ['item-0','item-1',...[0,1,4,5,6,7,8,10].map(v=>'face-'+v)]){
    css+='\n.pic.'+name+'{background-image:'+asset('../../../../src/assets/jade/folio/'+name+'.webp')+'}'
  }
  fs.writeFileSync(out,`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#16493f"><title>江夏府库 · 道具管理交互原型</title><style>${css}</style></head>
<body><div id="device"><main id="screen" aria-label="道具管理"></main><div role="status" id="toast"></div></div><dialog></dialog>
<script>${script}</script></body></html>`)
  console.log('Built',out,fs.statSync(out).size)
}
build().catch(e=>{console.error(e);process.exitCode=1})
