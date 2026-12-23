import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
const DIST = join(process.cwd(), "dist"); const PORT = 4186;
const MIME = { ".html":"text/html",".js":"text/javascript",".css":"text/css",".svg":"image/svg+xml",".png":"image/png" };
const server = createServer(async (req,res)=>{ try{ let p=decodeURIComponent((req.url??"/").split("?")[0]); if(p==="/")p="/index.html";
  const data=await readFile(join(DIST,p)); res.writeHead(200,{"Content-Type":MIME[extname(p)]??"application/octet-stream"}); res.end(data);}catch{res.writeHead(404).end();} });
await new Promise(r=>server.listen(PORT,"127.0.0.1",r));
const browser = await chromium.launch({headless:true,args:["--enable-unsafe-swiftshader","--use-gl=angle","--use-angle=swiftshader"]});
const page = await browser.newPage({viewport:{width:1100,height:650}});
await page.goto(`http://127.0.0.1:${PORT}/`);
await page.waitForFunction(()=>Boolean(window.__porto),null,{timeout:45000});
await page.evaluate(()=>window.__porto.ready);
await page.evaluate(()=>{window.__porto.setHour(13); window.__porto.setQuality("high"); window.__porto.setSpeed(4);});
await page.evaluate(()=>window.__porto.waitFrames(20));

// guindaste perfil 3/4 completo
await page.evaluate(()=>window.__porto.setCameraPos(88,52,96, 0,26,2));
await page.evaluate(()=>window.__porto.waitFrames(15));
await page.screenshot({path:"/tmp/crane-34.png"});

// espera o guindaste transportar contêiner, pausa e enquadra trolley+spreader
await page.waitForFunction(()=>/Transportando/.test(window.__porto.getStats().cranePhase),null,{timeout:60000});
await page.evaluate(()=>window.__porto.pause());
await page.evaluate(()=>window.__porto.setCameraPos(46,40,58, 0,26,-6));
await page.evaluate(()=>window.__porto.waitFrames(10));
await page.screenshot({path:"/tmp/crane-carrying.png"});
const st = await page.evaluate(()=>window.__porto.getStats());
console.log("phase:", st.cranePhase, "moved:", st.containers.moved, "cycles:", st.containers.cycles);
await browser.close(); await new Promise(r=>server.close(r));
