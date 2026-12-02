"use strict";
const $ = id => document.getElementById(id);
const device = $("device");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const nodeIds = ["19144", "19182", "19330", "19349", "19369", "19396", "19418"];
const labels = ["初始", "下拉临界", "刷新提示", "继续下拉", "松手提示", "二楼临界", "二楼"];
// 所有坐标相对 360dp 样机顶边，二楼终态使用独立的布局层。
const positions = [
  {feed:129, guide:66, invitation:148, nav:1, peek:0, width:200, floor:0, gradient:116},
  {feed:201, guide:141, invitation:148, nav:1, peek:0, width:200, floor:0, gradient:116},
  {feed:201, guide:141, invitation:148, nav:1, peek:0, width:200, floor:0, gradient:116},
  {feed:226, guide:166, invitation:148, nav:0, peek:0, width:200, floor:0, gradient:116},
  {feed:226, guide:166, invitation:148, nav:0, peek:0, width:200, floor:0, gradient:116},
  {feed:316, guide:166, invitation:238, nav:0, peek:1, width:300, floor:0, gradient:117},
  {feed:316, guide:166, invitation:238, nav:0, peek:1, width:300, floor:1, gradient:117}
];
const scenes = [
  {name:"首次下拉", from:0,to:1,ms:200,delay:0,curve:"Ease Out",trigger:"拖动首页，内容下移 72dp，露出下拉引导。",targets:["feed","guide"],check:"首屏内容和引导同步移动，状态栏与底栏固定。"},
  {name:"刷新提示", from:1,to:2,ms:0,delay:1,curve:"即时",trigger:"到达下拉临界，等待 1ms 后切换提示。",targets:["guide"],check:"提示切为「继续下拉进入二楼」，内容停在 Y = 201dp。"},
  {name:"继续下拉", from:2,to:3,ms:200,delay:0,curve:"Linear",trigger:"继续向下拖动，导航淡出，内容再下移 25dp。",targets:["feed","guide","nav"],check:"导航背景保留，栏目、搜索栏与角标淡出。"},
  {name:"松手提示", from:3,to:4,ms:0,delay:1,curve:"即时",trigger:"继续下拉结束 1ms 后，单行提示切为双行提示。",targets:["invitation"],check:"先出现「松手进入二楼」，此时预览图透明。"},
  {name:"展开预览", from:4,to:5,ms:800,delay:1,curve:"Linear",trigger:"文字切换 1ms 后自动开始，插图从顶部中心放大。",targets:["peek","feed","invitation","gradient"],check:"预览图宽 200→300dp，透明度 0→1，顶边保持 39dp；内容 Y = 316dp。"},
  {name:"进入二楼", from:5,to:6,ms:744.2555,delay:0,curve:"Quick",trigger:"原型以拖动连接二楼。样机按画面文案在完成深拉后松手进入。",targets:["floor","home"],check:"展示最近常玩、最近访问的游戏、活动和帖子。Quick 的物理系数未返回，演示用归一化曲线近似两页过渡。"},
  {name:"返回首页", from:6,to:0,ms:766.5628,delay:0,curve:"Gentle",trigger:"原型为点击返回，画面提示全屏上划；样机支持两种操作。",targets:["floor","home"],check:"回到首页初始位置，下拉可再次触发。Gentle 的物理系数未返回，演示使用近似曲线。"}
];
const targetInfo = {
  feed:["首页内容","feed","dp"],guide:["单行引导","guide","dp"],invitation:["双行引导","invitation","dp"],
  nav:["导航内容","nav",""],peek:["二楼预览图","peek",""],gradient:["渐变顶边","gradient","dp"],
  floor:["二楼页面","floor",""],home:["首页页面","home",""]
};
let selected=0, current=0, revision=0, codeTab="web", activeTarget="";
let pose={...positions[0]};
let gesture=null;
const copyText = $("code");
function sample(curve,t) {
  if (curve==="Ease Out") {
    // cubic-bezier(0, 0, .58, 1)，按横坐标求解时间参数。
    let lo=0,hi=1;
    for(let i=0;i<16;i++){
      const u=(lo+hi)/2, x=3*(1-u)*u*u*.58+u*u*u;
      if(x<t) lo=u; else hi=u;
    }
    const u=(lo+hi)/2;
    return u*u*(3-2*u);
  }
  if(curve==="Quick") return 1-Math.exp(-8*t)*Math.cos(10*t);
  if(curve==="Gentle") return 1-(1+7*t)*Math.exp(-7*t);
  return t;
}
function applyPose(p, stage) {
  const dp = value => value/100+"rem";
  const alpha = value => Math.min(1, Math.max(0,value));
  $("feed").style.top=dp(p.feed);
  $("gradient").style.top=dp(p.gradient);
  $("guide").style.top=dp(p.guide);
  $("invitation").style.top=dp(p.invitation);
  $("guide").hidden=stage>=4;
  $("invitation").hidden=stage<4;
  $("guide").querySelector("p").textContent=stage<2?"游戏爱好者都在快爆":"继续下拉进入二楼";
  for(const child of $("nav").children) child.style.opacity=alpha(p.nav);
  $("peek").style.width=dp(p.width);
  $("peek").style.height=dp(p.width*255.984558/300);
  $("peek").style.opacity=alpha(p.peek);
  $("home").style.opacity=alpha(1-p.floor);
  $("floor").style.opacity=alpha(p.floor);
  $("floor").hidden=p.floor<=0;
  $("home").hidden=p.floor>=1;
}
function animateTo(scene, token) {
  const origin={...pose}, end=positions[scene.to];
  const duration=reducedMotion.matches?0:scene.ms/Number($("rate").value);
  const start=performance.now();
  return new Promise(resolve=>{
    function frame(now) {
      if(token!==revision) return resolve(false);
      const t=duration?Math.min(1,(now-start)/duration):1;
      const progress=t===1?1:sample(scene.curve,t);
      for(const key of Object.keys(end)) pose[key]=origin[key]+(end[key]-origin[key])*progress;
      applyPose(pose,scene.ms===0||t===1?scene.to:scene.from);
      if(t<1) requestAnimationFrame(frame);
      else {current=scene.to;resolve(true);}
    }
    frame(start);
  });
}
function place(stage) {
  pose={...positions[stage]};current=stage;applyPose(pose,stage);
}
function clearTarget() {
  document.querySelectorAll("[data-lit]").forEach(el=>el.removeAttribute("data-lit"));
  activeTarget="";
}
function showScene(index) {
  selected=index;clearTarget();
  $("measured").textContent="";
  const s=scenes[index];
  $("name").textContent=s.name;
  $("source").textContent="Figma 471:"+nodeIds[s.from]+" → 471:"+nodeIds[s.to];
  $("trigger").textContent=s.trigger;
  $("duration").textContent=Number(s.ms.toFixed(2))+" ms";
  $("delay").textContent=s.delay+" ms";$("curve").textContent=s.curve;
  $("accept").textContent=s.check;
  document.querySelectorAll("#scenes button").forEach((b,i)=>b.setAttribute("aria-pressed",String(i===index)));
  $("tracks").replaceChildren(...s.targets.map(key=>{
    const [label,id,unit]=targetInfo[key],b=document.createElement("button");
    let a=positions[s.from][key],z=positions[s.to][key];
    if(key==="home"){a=1-positions[s.from].floor;z=1-positions[s.to].floor;}
    let detail=a===z?"切换文案":a+" → "+z+unit;
    if(key==="peek") detail+=" · 200 → 300dp";
    b.textContent=label+" · "+detail;
    b.onclick=()=>{clearTarget();activeTarget=id;$(id).setAttribute("data-lit","");};
    return b;
  }));
  renderCode();
}
async function play(index,token) {
  if(token!==revision)return false;
  const s=scenes[index];
  showScene(index);
  $("run").textContent="播放中 · "+s.name;
  if(s.delay && !reducedMotion.matches) await new Promise(r=>setTimeout(r,s.delay/Number($("rate").value)));
  if(token!==revision)return false;
  const started=performance.now();
  const ok=await animateTo(s,token);
  if(ok){
    $("run").textContent="已到达 · "+labels[current];
    $("measured").textContent="本次样机记录 · "+Math.round(performance.now()-started)+"ms（动画至终态，未含触发延迟） · "+(reducedMotion.matches?"系统减弱动效":$("rate").value+"×");
  }
  return ok;
}
function stop(){gesture=null;clearTarget();return ++revision;}
async function replay(index,full=false) {
  const token=stop();
  place(scenes[index].from);
  for(let i=index;i<(full?scenes.length:index+1);i++) if(!await play(i,token))break;
}
async function drive(g) {
  if(g.running)return;
  g.running=true;
  try {
    while(g.token===revision){
      const goal=g.deep?(g.released?6:5):g.first?2:0;
      if(current>=goal)break;
      if(!await play(current,g.token))return;
    }
    if(g.token===revision && g.released && !g.deep) {
      // 原稿未连出浅拉松手的刷新分支，使用本地模拟回位。
      if(current===2){$("guide").querySelector("p").textContent="正在刷新";$("run").textContent="正在刷新 · 本地模拟";
        await new Promise(r=>setTimeout(r,reducedMotion.matches?0:320));}
      if(g.token===revision){place(0);$("run").textContent="已回到首页 · 浅拉松手模拟";}
    }
  } finally {g.running=false;}
}
function beginGesture(e){
  if(!e.isPrimary||e.button!==0)return;
  const stage=current;
  const token=stop();
  place(stage);
  gesture={token,id:e.pointerId,start:e.clientY,stage,first:stage===2,deep:false,released:false,running:false};
  device.setPointerCapture(e.pointerId);
}
function updateGesture(e){
  const g=gesture;if(!g||g.id!==e.pointerId||g.stage===6)return;
  const dy=(e.clientY-g.start)*360/device.clientWidth;
  if(dy>=12)g.first=true;
  if(dy>=(g.stage===2?25:97)||g.stage>=3&&dy>=12)g.deep=true;
  if(g.first||g.deep)void drive(g);
}
function finishGesture(e){
  const g=gesture;if(!g||g.id!==e.pointerId)return;
  updateGesture(e);gesture=null;
  const dy=(e.clientY-g.start)*360/device.clientWidth;
  if(g.stage===6){if(dy<=-32||Math.abs(dy)<8)void replay(6);return;}
  if(dy<8 && g.stage!==5){
    stop();place(0);showScene(0);$("run").textContent="已取消下拉 · 初始";return;
  }
  if(g.stage===5 && Math.abs(dy)<8)g.deep=true;
  g.released=true;void drive(g);
}
device.onpointerdown=beginGesture;device.onpointermove=updateGesture;device.onpointerup=finishGesture;
device.onpointercancel=()=>{const stage=gesture?.stage===6?6:0;stop();place(stage);$("run").textContent="手势取消 · "+labels[stage];};
device.onkeydown=e=>{if(["ArrowDown","ArrowUp","Enter"].includes(e.key)){e.preventDefault();void replay(current===6?6:current);}};
$("reset").onclick=()=>{stop();place(0);showScene(0);$("run").textContent="已复位 · 等待操作";};
function replayInPreview(index, full=false){
  if(document.body.classList.contains("inspecting"))togglePanel(false);
  return replay(index,full);
}
$("sequence").onclick=()=>replayInPreview(0,true);$("replay").onclick=()=>replayInPreview(selected);
scenes.forEach((s,i)=>{const b=document.createElement("button");b.textContent=s.name;b.onclick=()=>replay(i);$("scenes").append(b);});
function togglePanel(open){
  document.body.classList.toggle("inspecting",open);
  $("open-panel").setAttribute("aria-expanded",String(open));
  (open?$("close-panel"):$("open-panel")).focus({preventScroll:true});
}
$("open-panel").onclick=()=>togglePanel(true);$("close-panel").onclick=()=>togglePanel(false);
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&document.body.classList.contains("inspecting"))togglePanel(false);});
new ResizeObserver(()=>{$("dimensions").textContent=device.clientWidth+" × "+device.clientHeight+" px";}).observe(device);
function androidSnippet(s) {
  const start=positions[s.from],end=positions[s.to];
  const lines=["// Kotlin · Android View 参考；以下 View 已绑定并完成首次布局。","// 各坐标以同一个样机父容器为原点。触发前先取消上一段 animator。"];
  const float=n=>Number(n.toFixed(5))+"f";
  const parents=["feed","guide","invitation","gradient"];
  if(s.delay) lines.push("// 触发延迟 "+s.delay+"ms");
  if(!s.ms){
    lines.push("guide.postDelayed({");
    if(s.to===2)lines.push('    guideLabel.text = "继续下拉进入二楼"');
    else lines.push("    guide.visibility = View.INVISIBLE","    invitation.visibility = View.VISIBLE");
    lines.push("}, "+s.delay+"L)");
    return lines.join("\n");
  }
  lines.push("val density = feed.resources.displayMetrics.density","val animator = ValueAnimator.ofFloat(0f, 1f).apply {","    duration = "+Math.round(s.ms)+"L","    startDelay = "+s.delay+"L");
  const interpolators={
    "Ease Out":"PathInterpolator(0f, 0f, 0.58f, 1f)",
    "Linear":"LinearInterpolator()",
    "Quick":"TimeInterpolator { t -> if (t >= 1f) 1f else (1.0 - exp(-8.0*t) * cos(10.0*t)).toFloat() }",
    "Gentle":"TimeInterpolator { t -> if (t >= 1f) 1f else (1.0 - (1.0+7.0*t) * exp(-7.0*t)).toFloat() }"
  };
  if(s.to===6||s.from===6)lines.push("    // 与样机相同的预设近似；exp、cos 引自 kotlin.math。","    home.visibility = View.VISIBLE","    floor.visibility = View.VISIBLE");
  lines.push("    interpolator = "+interpolators[s.curve],"    addUpdateListener { anim ->","        val t = anim.animatedValue as Float");
  const lerp=k=>"("+float(start[k])+" + ("+float(end[k])+" - "+float(start[k])+") * t)";
  for(const k of parents) if(start[k]!==end[k]) lines.push("        "+k+".y = "+lerp(k)+" * density");
  if(start.nav!==end.nav)lines.push("        listOf(titleBar, searchBar, newBadge).forEach { it.alpha = "+lerp("nav")+" }");
  if(start.peek!==end.peek)lines.push("        peek.alpha = "+lerp("peek"),"        // 预览图放在水平居中、顶部固定的容器内。","        val widthPx = "+lerp("width")+" * density","        peek.updateLayoutParams {","            width = widthPx.roundToInt()","            height = (widthPx * 255.984558f / 300f).roundToInt()","        }");
  if(start.floor!==end.floor)lines.push("        floor.alpha = "+lerp("floor")+".coerceIn(0f, 1f)","        home.alpha = 1f - floor.alpha");
  lines.push("    }");
  if(s.from===6)lines.splice(2,0,"// 返回前把首页各层放回初始布局，或与容器淡入同步插值。");
  if(s.to===6||s.from===6)lines.push("    // 已取消的转场由下一次操作接管。","    doOnEnd { if (animatedFraction == 1f) "+(s.to===6?"home":"floor")+".visibility = View.INVISIBLE }");
  lines.push("}","animator.start()");
  return lines.join("\n");
}
function renderCode(){
  const s=scenes[selected];
  $("filename").textContent=codeTab==="web"?"app.js · 当前场景配置及实际执行函数":"Kotlin · Android View 实现参考（未编译）";
  copyText.textContent=codeTab==="android"?androidSnippet(s):[
    "// app.js · "+s.name,
    JSON.stringify(s,null,2),
    "// 原稿起止坐标（dp）与透明度",
    JSON.stringify(positions[s.from]),JSON.stringify(positions[s.to]),
    play.toString(),animateTo.toString(),sample.toString(),applyPose.toString(),
    "// 手势触发与自动衔接",updateGesture.toString(),finishGesture.toString(),drive.toString()
  ].join("\n\n");
}
document.querySelectorAll("[data-code]").forEach(b=>b.onclick=()=>{
  codeTab=b.dataset.code;
  document.querySelectorAll("[data-code]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));
  renderCode();
});
$("copy").onclick=async()=>{
  try {
    await navigator.clipboard.writeText(copyText.textContent);
    $("copy").textContent="已复制";
  } catch {
    const range=document.createRange();range.selectNodeContents(copyText);
    const selection=getSelection();selection.removeAllRanges();selection.addRange(range);
    $("copy").textContent=document.execCommand("copy")?"已复制":"已选中代码";
  }
  setTimeout(()=>$("copy").textContent="复制",1500);
};
place(0);showScene(0);
