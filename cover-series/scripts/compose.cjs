'use strict';
// Run with node compose.cjs path/to/layout.json out/prefix [--psd]
// Coordinates in canvas pixels, layers ordered back to front. Always local.
const {createCanvas,loadImage,GlobalFonts}=require('@napi-rs/canvas')
const ps=require('ag-psd')
const {randomUUID}=require('node:crypto')
const fs=require('node:fs'),path=require('node:path')
ps.initializeCanvas(createCanvas)
const [json,prefix,mode]=process.argv.slice(2)
if (!json||!prefix||!['--psd',undefined].includes(mode))throw Error('node compose.cjs layout.json prefix [--psd]')
const dir=path.dirname(path.resolve(json)), spec=JSON.parse(fs.readFileSync(json,'utf8')),emit=mode==='--psd'
const W=spec.width||1080,H=spec.height||1440
if (![W,H].every(n=>Number.isInteger(n)&&n>0&&n<=8192))throw Error('Invalid canvas dimensions')
const board=createCanvas(W,H),target=board.getContext('2d'),placed=[],fontMap=new Map(),check=[]
const filename=k=>path.resolve(dir,k)
const rgb=h=>{if(!/^#[0-9a-f]{6}$/i.test(h)) throw Error('Expected #RRGGBB');let v=parseInt(h.slice(1),16);return {r:v>>16,g:v>>8&255,b:v&255}}
let nextID=0
const polygon=points=>points.map(([x,y])=>({linked:false,points:[x,y,x,y,x,y]}))
function circle([x,y,r]){
 let b=.55228475*r
 return [[x-b,y-r,x,y-r,x+b,y-r],[x+r,y-b,x+r,y,x+r,y+b],[x+b,y+r,x,y+r,x-b,y+r],[x-r,y+b,x-r,y,x-r,y-b]].map(points=>({linked:true,points}))
}
function vector(g,knots,fill,o){
 g.beginPath();g.moveTo(knots[0].points[2],knots[0].points[3])
 for(let i=0;i<knots.length;i++){
   const from=knots[i].points,to=knots[(i+1)%knots.length].points
   g.bezierCurveTo(from[4],from[5],to[0],to[1],to[2],to[3])
 }
 g.closePath();g.fillStyle=fill;g.fill()
 o.vectorMask={paths:[{knots,open:false,operation:'combine',fillRule:'non-zero'}]}
 o.vectorFill={type:'color',color:rgb(fill)}
}
function renderText(g,l,o){
 if (typeof l.text!=='string'||!l.text.trim()||/[\r\n]/.test(l.text))throw Error('Use a separate layer per line')
 const f=spec.fonts[l.font]
 if(!f||!f.ps)throw Error('Missing PostScript font name')
 let alias=fontMap.get(l.font)
 if(!alias){
  alias='CoverFont'+fontMap.size
  if(!GlobalFonts.registerFromPath(filename(f.file),alias))throw Error('Missing font '+f.file)
  fontMap.set(l.font,alias)
 }
 const theta=(l.degrees||0)*Math.PI/180,s=Math.sin(theta),c=Math.cos(theta),sx=l.sx??1,sy=l.sy??1
 const matrix=[sx*c,sx*s,-sy*s,sy*c,l.x,l.y],size=l.size
 if(!matrix.every(Number.isFinite)||size<=0||!Number.isFinite(size))throw Error('Invalid type position')
 g.fillStyle=l.color;g.font=size+'px "'+alias+'"';g.textBaseline='alphabetic'
 const m=g.measureText(l.text),left=-m.actualBoundingBoxLeft,right=m.actualBoundingBoxRight,top=-m.actualBoundingBoxAscent,bottom=m.actualBoundingBoxDescent
 const bounds={}
 for(const [key,val] of Object.entries({left,right,top,bottom}))bounds[key]={units:'Pixels',value:val}
 const pts=[left,right].flatMap(x=>[top,bottom].map(y=>[matrix[0]*x+matrix[2]*y+l.x,matrix[1]*x+matrix[3]*y+l.y]))
 if(!l.bleed&&pts.some(([x,y])=>x<0||x>W||y<0||y>H))throw Error(l.name+' 超出画布，请调整字号或断行')
 if(l.maxWidth&&m.width*sx>l.maxWidth+.5)throw Error(l.name+' 超出版心，请重排')
 g.setTransform(...matrix);g.fillText(l.text,0,0);g.resetTransform()
 o.text={text:l.text,transform:matrix,shapeType:'point',antiAlias:'sharp',gridding:'none',orientation:'horizontal',useFractionalGlyphWidths:true,
  style:{font:{name:f.ps,script:f.script??25,type:1,synthetic:0},fontSize:size,fillColor:rgb(l.color),autoKerning:true},
  bounds,boundingBox:bounds,paragraphStyle:{justification:'left',autoHyphenate:false}}
 check.push(l.text)
}
async function renderLayers(layers){
 const items=[]
 for(const l of layers){
  const o={name:l.name,id:++nextID}
  if(l.layers){o.children=await renderLayers(l.layers);o.opened=true;items.push(o);continue}
  const sheet=createCanvas(W,H),g=sheet.getContext('2d')
  if(l.kind==='text'){renderText(g,l,o)}
  else if(l.kind==='circle')vector(g,circle(l.circle),l.color,o)
  else if(l.kind==='polygon')vector(g,polygon(l.points),l.color,o)
  else if(l.kind==='image'||l.kind==='smart'){
   const file=fs.readFileSync(filename(l.src))
   const im=await loadImage(file)
   const x=l.x??0,y=l.y??0,w=l.width??im.width,h=l.height??im.height
   if(!l.stretch&&Math.abs((w/h)/(im.width/im.height)-1)>.005)throw Error(l.name+' 请等比缩放素材')
   g.drawImage(im,x,y,w,h)
   if(l.kind==='smart'){
    if(!file.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')))throw Error('Use PNG for embedded images')
    const id=randomUUID()
    placed.push({id,name:'artwork-'+o.id+'.png',data:file,type:'png '})
    o.placedLayer={id,placed:randomUUID(),type:'raster',width:im.width,height:im.height,resolution:{value:72,units:'Density'},transform:[x,y,x+w,y,x+w,y+h,x,y+h]}
   }
  }else throw Error('Unknown layer kind '+l.kind)
  if(l.clip){const prev=items.at(-1); if(!prev?.canvas||prev.clipping)throw Error("A clip needs one base layer");o.clipping=true; const clip=createCanvas(W,H),gc=clip.getContext("2d");gc.drawImage(prev.canvas,0,0);gc.globalCompositeOperation="source-in";gc.drawImage(sheet,0,0);target.drawImage(clip,0,0)} else target.drawImage(sheet,0,0)
  o.canvas=sheet;items.push(o)
 }
 return items
}
async function run(){
 for(const ext of emit?['png','psd']:['png'])if(fs.existsSync(prefix+'.'+ext))throw Error('换一个输出名称，保留已确认的文件')
 const children=await renderLayers(spec.layers)
 const psd={width:W,height:H,canvas:board,children,linkedFiles:placed,imageResources:{resolutionInfo:{horizontalResolution:72,horizontalResolutionUnit:'PPI',widthUnit:'Inches',verticalResolution:72,verticalResolutionUnit:'PPI',heightUnit:'Inches'}}}
 fs.mkdirSync(path.dirname(path.resolve(prefix)),{recursive:true})
 fs.writeFileSync(prefix+'.png',board.toBuffer('image/png'))
 if(emit){
  const buf=ps.writePsdBuffer(psd,{trimImageData:true,noBackground:true})
  const proof=ps.readPsd(buf,{skipCompositeImageData:true,skipLayerImageData:true})
  const all=nodes=>nodes.flatMap(x=>x.children?all(x.children):[x])
  const flat=all(proof.children)
  const words=flat.filter(x=>x.text).map(x=>x.text.text)
  if(JSON.stringify(words)!==JSON.stringify(check)||proof.width!==W||proof.height!==H)throw Error('Type/dimensions check failed')
  const objects=flat.filter(x=>x.placedLayer)
  if(objects.length!==placed.length||objects.some(x=>!proof.linkedFiles.some(f=>f.id===x.placedLayer.id&&f.data?.length)))throw Error('Embedded data check failed')
  fs.writeFileSync(prefix+'.psd',buf)
  console.log(flat.map(x=>[x.name,x.text?.text||x.placedLayer?.type||x.vectorMask?.paths.length||'pixel',x.left,x.top,x.right,x.bottom]))
 }
 console.log(W,H,emit?'PNG + PSD':'PNG')
}
run().catch(e=>{console.error(e);process.exitCode=1})
