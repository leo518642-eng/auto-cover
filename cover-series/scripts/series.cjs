'use strict'
// Render one approved design in several formats. Never mutates the master layout.
const fs = require('node:fs'), path = require('node:path')
const {spawnSync}=require('node:child_process'),{createHash}=require('node:crypto')
const {loadImage}=require('@napi-rs/canvas')
const [name,out,...flags]=process.argv.slice(2)
const assert=(test,reason)=>{if(!test)throw new Error(reason)}
function read(p){return JSON.parse(fs.readFileSync(p,'utf8'))}
function hash(file){return createHash('sha256').update(fs.readFileSync(file)).digest('hex')}
function flatten(a){return a.flatMap(l=>l.layers?flatten(l.layers):[l])}
function hydrate(spec,dir){
 for(const f of Object.values(spec.fonts||{}))f.file=path.resolve(dir,f.file)
 for(const l of flatten(spec.layers))if(l.src)l.src=path.resolve(dir,l.src)
 return spec
}
function locks(spec){
 const a=flatten(spec.layers)
 return JSON.stringify({
  titles:a.filter(l=>l.kind==='text').map(l=>[l.text,spec.fonts[l.font].ps,hash(spec.fonts[l.font].file),l.color]),
  people:a.filter(l=>l.kind==='smart'||l.lockSource).map(l=>hash(l.src))
 })
}
async function adapt(master,entry,base){
 const {id,width:W,height:H}=entry
 if(entry.layout){
  const file=path.resolve(base,entry.layout)
  const manual=hydrate(read(file),path.dirname(file))
  assert(manual.width===W && manual.height===H,id+' 画布不匹配')
  return manual
 }
 const v=structuredClone(master),k=H/master.height,extra=W-master.width*k
 v.width=W; v.height=H
 for(const l of flatten(v.layers)){
  const anchor=l.anchor??(l.kind==='smart'?1:0), dx=anchor*extra
  const xy=([x,y])=>[x*k+dx,y*k]
  if(l.kind==='image'||l.kind==='smart'){
   const im=await loadImage(l.src)
   if(l.fit==='cover'){
    assert(l.kind!=='smart', '只给无字背景启用 cover')
    const scale=Math.max(W/im.width,H/im.height)
    l.width=scale*im.width;l.height=scale*im.height
    l.x=(W-l.width)*(l.anchor??0.5);l.y=(H-l.height)*0.5
   }else{
    l.width=(l.width??im.width)*k;l.height=(l.height??im.height)*k
    ;[l.x,l.y]=xy([l.x||0,l.y||0])
   }
  }else if(l.kind==='text'){
   ;[l.x,l.y]=xy([l.x,l.y]); l.size*=k
   if(l.maxWidth)l.maxWidth*=k
  }else if(l.kind==='polygon')l.points=l.points.map(xy)
  else if(l.kind==='circle')l.circle=[...xy(l.circle),l.circle[2]*k]
  const patch=l.adapt?.[id]||{}
  const allowed=['x','y','size','sx','sy','degrees','maxWidth','width','height','circle','points','src']
  for(const [key,val] of Object.entries(patch)){
   assert(allowed.includes(key),'适配时只调整位置、尺寸和背景。无效字段 '+key)
   l[key]=key==='src'?path.resolve(base,val):val
  }
 }
 return v
}
async function main(){
 assert(name&&out&&flags.includes('--confirmed'),'待用户确认后执行 node series.cjs layout.json 新目录 --confirmed [--png-only]')
 const dir=path.dirname(path.resolve(name)),m=hydrate(read(name),dir)
 assert(!fs.existsSync(out),'请使用新目录，避免覆盖已确认版本')
 const fixed=locks(m),psd=!flags.includes('--png-only')
 const outputs=m.outputs||[{id:'3x4',width:m.width,height:m.height},{id:'1x1',width:1440,height:1440},{id:'4x3',width:1920,height:1440}]
 const work=new Map()
 assert(outputs.length>0,'请指定输出尺寸')
 for(const item of outputs){
  assert(/^[a-z0-9_-]+$/i.test(item.id)&&!work.has(item.id),'请填写唯一的英文尺寸名')
  const spec=await adapt(m,item,dir)
  assert(locks(spec)===fixed,item.id+' 标题、字库、颜色或锁定图片与主版不一致')
  for(const l of flatten(spec.layers)){
   assert(!l.stretch,'禁止拉伸图片')
   if(l.kind==='smart'){
     const im=await loadImage(l.src)
     assert(Math.abs((l.width||im.width)/(l.height||im.height)*im.height/im.width-1)<.005, '人物必须等比缩放')
   }
  }
  work.set(item.id,spec)
 }
 fs.mkdirSync(out,{recursive:true})
 const temp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'series-'))
 const manifest=[]
 try{
  for(const [id,spec] of work){
   const p=path.join(temp,id+'.json'),prefix=path.join(out,'cover-'+id)
   fs.writeFileSync(p,JSON.stringify(spec))
   const r=spawnSync(process.execPath,[path.join(__dirname,'compose.cjs'),p,prefix,...psd?['--psd']:[]],{stdio:'inherit'})
   assert(r.status===0,'未完成 '+id+'，请修正后另存新目录')
   const file=prefix+'.png'
   if(m.approvedPNG && id===(m.approvedId||'3x4'))assert(hash(file)===hash(path.resolve(dir,m.approvedPNG)),'与确认图不一致，请核对主图版本')
   manifest.push({id,width:spec.width,height:spec.height,files:[path.basename(file),...psd?[path.basename(prefix)+'.psd']:[]]})
  }
  fs.writeFileSync(path.join(out,'sizes.json'),JSON.stringify(manifest,null,2))
 }finally{fs.rmSync(temp,{recursive:true,force:true})}
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
