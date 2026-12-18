const {spawn}=require('node:child_process');
const {createInterface}=require('node:readline');

const root='https://appassets.androidplatform.net/game/';
const types={html:'text/html',js:'text/javascript',css:'text/css',xml:'application/xml',json:'application/json',
  png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml',mp3:'audio/mpeg',
  woff2:'font/woff2',woff:'font/woff',ttf:'font/ttf',ogg:'audio/ogg',wav:'audio/wav',ico:'image/x-icon'};
function archive(path){
  const zip=spawn(process.env.PYTHON||(process.platform==='win32'?'python':'python3'),['-u','-X','utf8','-c',`
import zipfile,sys,base64,json
with zipfile.ZipFile(sys.argv[1]) as z:
 # aapt2 writes UTF-8 names, sometimes without the ZIP language flag.
 paths={(f.filename if f.flag_bits&0x800 else f.filename.encode("cp437").decode("utf-8")):f for f in z.infolist()}
 for line in sys.stdin:
  try: print(base64.b64encode(z.read(paths["assets/www/"+json.loads(line)])).decode("ascii"))
  except KeyError: print("!")
`,path],{stdio:['pipe','pipe','inherit'],windowsHide:true});
  const pending=[];
  createInterface({input:zip.stdout}).on('line',line=>pending.shift()?.(line==='!'?null:Buffer.from(line,'base64')));
  let closed=false;
  const finish=()=>{closed=true;pending.splice(0).forEach(resolve=>resolve(null))};
  zip.on('error',e=>{console.error('APK 读取程序无法启动',e.message);finish();});
  zip.once('close',finish);
  return {
    read:name=>new Promise(resolve=>{
      if(closed)return resolve(null);
      pending.push(resolve);zip.stdin.write(JSON.stringify(name)+'\n');
    }),
    close:()=>zip.stdin.end()
  };
}

async function mount(page,zip,errors,assets=new Set(),{mediaRanges=false}={}){
   await page.route('**/*',async route=>{
     const request=route.request(),url=request.url();
     if(!url.startsWith(root)||request.method()!=='GET'){
       errors.push('非包内请求 '+url);
       return route.abort();
     }
     const name=decodeURIComponent(url.slice(root.length).split('?')[0]);
     const body=await zip.read(name);
     if(!body){errors.push('缺失 '+name);return route.fulfill({status:404,body:''});}
     assets.add(name);
     // Only the music seek test needs transport-level byte ranges. HTTP 200
     // is otherwise retained to exercise the default offline asset loader.
     if(mediaRanges&&name.endsWith('.mp3')){
       const range=/^bytes=(\d+)-(\d*)$/.exec(request.headers().range||'');
       const headers={'Accept-Ranges':'bytes'};
       if(!range)return route.fulfill({contentType:types.mp3,headers,body});
       const start=Number(range[1]),end=Math.min(body.length-1,range[2]?Number(range[2]):body.length-1);
       if(start>end)return route.fulfill({status:416,headers:{'Content-Range':'bytes */'+body.length}});
       headers['Content-Range']='bytes '+start+'-'+end+'/'+body.length;
       return route.fulfill({status:206,headers,contentType:types.mp3,body:body.subarray(start,end+1)});
     }
     return route.fulfill({contentType:types[name.split('.').pop()]||'application/octet-stream',body});
   });
}
module.exports={mount,archive,root};
