"use strict";
const $ = id => document.getElementById(id);
const device = $("device");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const nodeIds = ["19144", "19182", "19330", "19349", "19369", "19396", "19418"];
const labels = ["初始", "下拉临界", "刷新提示", "继续下拉", "松手提示", "二楼临界", "二楼"];
// 所有坐标相对 360dp 样机顶边，二楼终态使用独立的布局层。
const positions = [
  {feed:129, guide:66, invitation:148, nav:1, peek:0, floor:0, gradient:116},
  {feed:201, guide:141, invitation:148, nav:1, peek:0, floor:0, gradient:116},
  {feed:201, guide:141, invitation:148, nav:1, peek:0, floor:0, gradient:116},
  {feed:226, guide:166, invitation:148, nav:0, peek:0, floor:0, gradient:116},
  {feed:226, guide:166, invitation:148, nav:0, peek:0, floor:0, gradient:116},
];
// 浅拉刷新按手势距离判定，进二楼按起拉阻尼折算后的有效距离判定。
const pull = { refresh: 12, guide: 72, startGain: 0.85, enter: 110, feather: 56, gain: 0.66, resistance: 150, fadeDistance: 100, replayDistance: 350, settleMs: 300 };
function effectivePull(raw) {
  const guideRaw = pull.guide / pull.startGain;
  return Math.min(raw, guideRaw) * pull.startGain + Math.max(0, raw - guideRaw);
}
function rawPull(effective) {
  return Math.min(effective, pull.guide) / pull.startGain + Math.max(0, effective - pull.guide);
}
function previewPose(distance) {
  const extra = Math.max(0, distance - pull.enter);
  const travel = pull.resistance * Math.log1p(pull.gain * extra / pull.resistance);
  return {
    ...positions[4], feed: positions[4].feed + travel, invitation: positions[4].invitation + travel,
    gradient: positions[4].gradient + travel, peek: -Math.expm1(-travel / pull.fadeDistance)
  };
}
positions[5] = previewPose(effectivePull(pull.replayDistance));
positions[6] = { ...positions[5], floor: 1 };
const scenes = [
  {name:"首次下拉", from:0,to:1,ms:200,delay:0,curve:"Ease Out",trigger:"起拉位移按手势的 85% 跟随，手指拉约 85dp 时内容下移 72dp。",targets:["feed","guide"],check:"首屏内容和引导同步移动，状态栏与底栏固定。"},
  {name:"刷新提示", from:1,to:2,ms:0,delay:1,curve:"即时",trigger:"有效下拉到 72dp 时切换提示。",targets:["guide"],check:"提示切为「继续下拉进入二楼」，内容停在 Y = 201dp。"},
  {name:"继续下拉", from:2,to:3,ms:200,delay:0,curve:"Linear",trigger:"继续向下拖动，导航淡出，内容再下移 25dp。",targets:["feed","guide","nav"],check:"导航背景保留，栏目、搜索栏与角标淡出。"},
  {name:"松手提示", from:3,to:4,ms:0,delay:1,curve:"即时",trigger:"有效下拉到 110dp（手势约 123dp） 时，单行提示切为双行提示。",targets:["invitation"],check:"先出现「松手进入二楼」，此时负一屏刚开始显现。"},
  {name:"展开预览", from:4,to:5,ms:800,delay:1,curve:"Linear",trigger:"有效下拉超过 110dp 后继续拖，首页逐渐下移，负一屏从露出的区域渐显。停住保持，上推可收回。",targets:["peek","feed","invitation","gradient"],check:"超出阈值后的位移 = 150 × ln(1 + 0.66 × 超出距离 / 150)，单位 dp。预览图标与文字在下缘 56dp 内渐隐。预览和提示共用一层青色渐变，渐变起点与提示同步下移。阻尼与渐隐距离为演示调校值。自动重播模拟下拉至 350dp。"},
  {name:"进入二楼", from:5,to:6,ms:pull.settleMs,delay:0,curve:"Ease Out",trigger:"按住可往返拖动。松手时有效下拉达到 110dp，才从当前预览进入二楼。",targets:["floor","home"],check:"展示最近常玩、最近访问的游戏、活动和帖子。松手后以 Ease Out 过渡 300ms。"},
  {name:"返回首页", from:6,to:0,ms:766.5628,delay:0,curve:"Gentle",trigger:"原型为点击返回，画面提示全屏上划；样机支持两种操作。",targets:["floor","home"],check:"回到首页初始位置，下拉可再次触发。Gentle 的物理系数未返回，演示使用近似曲线。"}
];
const targetInfo = {
  feed:["首页内容","feed","dp"],guide:["单行引导","guide","dp"],invitation:["双行引导","invitation","dp"],
  nav:["导航内容","nav",""],peek:["负一屏预览","floor",""],gradient:["渐变顶边","gradient","dp"],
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
  const floor = $("floor");
  const settle = alpha(p.floor);
  const opacity = alpha(p.peek) + (1 - alpha(p.peek)) * settle;
  // 渐隐只作用于透明的二楼内容层。图标下方和提示文字背后透出同一张首页渐变。
  const closed = 1 - settle;
  const edge = Math.max(0, p.feed - 78);
  const stopAt = y => `calc(${settle * 100}% + ${dp(closed * y)})`;
  const mask = settle === 1 ? "none" :
    `linear-gradient(to bottom, black ${stopAt(Math.max(0, edge - pull.feather))}, transparent ${stopAt(edge)})`;
  floor.style.webkitMaskImage = mask;
  floor.style.maskImage = mask;
  floor.style.opacity = opacity;
  floor.hidden = opacity <= 0;
  floor.inert = settle < 1;
  $("home").style.opacity = closed;
  $("home").hidden = settle >= 1;
}
function animateTo(scene, token, rate = Number($("rate").value)) {
  const origin={...pose};
  const end=scene.to===6 ? {...origin, floor:1} : positions[scene.to];
  const duration=reducedMotion.matches?0:scene.ms/rate;
  const start=performance.now();
  return new Promise(resolve=>{
    function frame(now) {
      if(token!==revision) return resolve(false);
      const t=duration?Math.min(1,(now-start)/duration):1;
      const progress=t===1?1:sample(scene.curve,t);
      if (scene.from === 4 && scene.to === 5) {
        pose = previewPose(pull.enter + (effectivePull(pull.replayDistance) - pull.enter) * progress);
      } else {
        for(const key of Object.keys(end)) pose[key]=origin[key]+(end[key]-origin[key])*progress;
      }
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
  const dragging = index < 6;
  $("duration").textContent = dragging ? (index === 5 ? pull.settleMs+"ms" : [1,3].includes(index) ? "即时" : "随拖动") : Number(s.ms.toFixed(2))+" ms";
  $("delay").textContent = (dragging ? 0 : s.delay) + " ms";
  $("curve").textContent = dragging ? (index === 5 ? "Ease Out" : [1,3].includes(index) ? "即时" : index === 4 ? "递增阻尼" : index === 0 ? "跟手 × 0.85" : "距离线性") : s.curve;
  if (index === 5) $("source").textContent += " · 原稿 Quick / 744.26ms · 验收调整为松手触发";
  else if (dragging) $("source").textContent += " · 原稿 " + s.curve + " / " + Number(s.ms.toFixed(2)) + "ms";
  $("accept").textContent=s.check;
  document.querySelectorAll("#scenes button").forEach((b,i)=>b.setAttribute("aria-pressed",String(i===index)));
  $("tracks").replaceChildren(...s.targets.map(key=>{
    const [label,id,unit]=targetInfo[key],b=document.createElement("button");
    let a=positions[s.from][key],z=positions[s.to][key];
    if(key==="home"){a=1-positions[s.from].floor;z=1-positions[s.to].floor;}
    let detail=a===z?"切换文案":a+" → "+z+unit;
    if (key === "peek") detail = "随下拉渐显";
    else if (index === 4) detail = "按阻尼位移下移";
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
    $("measured").textContent="自动重播 · "+Math.round(performance.now()-started)+"ms（动画至终态，未含触发延迟） · "+(reducedMotion.matches?"系统减弱动效":$("rate").value+"×");
  }
  return ok;
}
function stop(){gesture=null;clearTarget();return ++revision;}
async function replay(index,full=false) {
  const token=stop();
  place(scenes[index].from);
  for(let i=index;i<(full?scenes.length:index+1);i++) if(!await play(i,token))break;
}
function progressBetween(distance, from, to) {
  return Math.max(0, Math.min(1, (distance - from) / (to - from)));
}
function drawPull(rawDistance) {
  const d = effectivePull(rawDistance);
  let from, to, progress, stage;
  if (d < pull.guide) {
    from = 0; to = 1; stage = 0;
    progress = progressBetween(d, 0, pull.guide);
  } else if (d < pull.enter) {
    from = 2; to = 3; stage = 2;
    progress = progressBetween(d, pull.guide, pull.enter);
  } else {
    pose = previewPose(d);
    current = 4;
    applyPose(pose, current);
    return { distance: d, segment: 4, progress: pose.peek };
  }
  for (const key of Object.keys(pose)) {
    pose[key] = positions[from][key] + (positions[to][key] - positions[from][key]) * progress;
  }
  applyPose(pose, stage);
  current = stage;
  return { distance: d, segment: from, progress };
}
function beginGesture(e) {
  if (!e.isPrimary || e.button !== 0 || (pose.floor > 0 && pose.floor < 1)) return;
  const inFloor = current === 6 && pose.floor === 1;
  let startDistance = pose.feed - positions[0].feed;
  if (pose.peek > 0) startDistance = pull.enter + pull.resistance / pull.gain * Math.expm1((pose.feed - positions[4].feed) / pull.resistance);
  else if (pose.nav < 1) startDistance = pull.guide + (1 - pose.nav) * (pull.enter - pull.guide);
  const token = stop();
  gesture = { token, id:e.pointerId, startY:e.clientY, startRaw:rawPull(startDistance), raw:rawPull(startDistance), distance:startDistance, inFloor };
  device.setPointerCapture(e.pointerId);
}
function updateGesture(e) {
  const g = gesture;
  if (!g || e.pointerId !== g.id || g.inFloor) return;
  const dy = (e.clientY - g.startY) * 360 / device.getBoundingClientRect().width;
  g.raw = Math.max(0, g.startRaw + dy);
  const part = drawPull(g.raw);
  g.distance = part.distance;
  if (selected !== part.segment) showScene(part.segment);
  $("run").textContent = "手势 " + Math.round(g.raw) + "dp · 有效下拉 " + Math.round(g.distance) + "dp";
  $("measured").textContent = (part.segment === 4 ? "负一屏可见度 " : "当前段进度 ") + Math.round(part.progress * 100) + "%";
}
async function settleRelease(g) {
  if (g.distance >= pull.enter) {
    const ms = pull.settleMs;
    showScene(5);
    $("run").textContent = "松手进入二楼";
    const finished = await animateTo(scenes[5], g.token, 1);
    if (finished) {
      $("run").textContent = "已到达 · 二楼";
      $("measured").textContent = "松手有效下拉 " + Math.round(g.distance) + "dp · 收尾配置 " +
        (reducedMotion.matches ? 0 : Math.round(ms)) + "ms";
    }
    return;
  }
  const refresh = g.raw >= pull.refresh;
  if (refresh) {
    $("run").textContent = "正在刷新 · 本地模拟";
    $("guide").querySelector("p").textContent = "正在刷新";
    if (!reducedMotion.matches) await new Promise(r => setTimeout(r, 320));
  }
  if (g.token !== revision) return;
  const finished = await animateTo({from:0,to:0,ms:160,curve:"Ease Out"},g.token,1);
  if (finished) {
    showScene(0);
    $("run").textContent = refresh ? "已回到首页 · 浅拉松手模拟" : "已取消下拉 · 初始";
  }
}
function finishGesture(e) {
  const g = gesture;
  if (!g || e.pointerId !== g.id) return;
  updateGesture(e);
  gesture = null;
  if (g.inFloor) {
    const dy = (e.clientY - g.startY) * 360 / device.clientWidth;
    if (dy <= -32 || Math.abs(dy) < 8) void replay(6);
    return;
  }
  void settleRelease(g);
}
device.onpointerdown = beginGesture;
device.onpointermove = updateGesture;
device.onpointerup = finishGesture;
device.onlostpointercapture = device.onpointercancel = e => {
  if (e.pointerId !== gesture?.id) return;
  const stage = gesture.inFloor ? 6 : 0;
  stop(); place(stage); showScene(stage);
  $("run").textContent = "手势取消 · " + labels[stage];
};
device.onkeydown=e=>{if(!gesture && ["ArrowDown","ArrowUp","Enter"].includes(e.key)){e.preventDefault();void replay(current===6?6:current);}};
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
function androidDragSnippet() {
  return `// Android View · 首页手势。view 已绑定；容器宽度对应设计稿 360dp。
// 二楼接管触摸后，由其返回操作调用 resetHome()。
val unit = container.width / 360f
// gradient 是 home 内铺满父布局的背景 View，位于业务内容下方。
val teal = Color.rgb(69,146,150)
container.setBackgroundColor(Color.WHITE)
home.setBackgroundColor(teal)
floor.setBackgroundColor(Color.TRANSPARENT)
gradient.background = PaintDrawable().apply {
    shape = RectShape()
    shaderFactory = object : ShapeDrawable.ShaderFactory() {
        override fun resize(width: Int, height: Int): Shader = LinearGradient(
            0f, 0f, 0f, 282f*unit, teal, Color.rgb(242,243,245), Shader.TileMode.CLAMP)
    }
}
var distance = 0f
var startY = 0f
var startDistance = 0f
var pointer = -1
var animator: ValueAnimator? = null
var revision = 0
fun progress(d: Float, a: Float, b: Float) = ((d-a)/(b-a)).coerceIn(0f,1f)
fun lerp(a: Float, b: Float, t: Float) = a + (b-a)*t

fun effectivePull(raw: Float): Float {
    val guideRaw = ${pull.guide}f / ${pull.startGain}f
    return minOf(raw, guideRaw)*${pull.startGain}f + (raw-guideRaw).coerceAtLeast(0f)
}
fun draw(raw: Float, settle: Float = 0f) {
    val d = effectivePull(raw)
    val header = progress(d, 0f, 72f)
    val navFade = progress(d, 72f, ${pull.enter}f)
    val extra = (d - ${pull.enter}f).coerceAtLeast(0f)
    val travel = ${pull.resistance}f * kotlin.math.ln1p(${pull.gain}f * extra / ${pull.resistance}f)
    val preview = -kotlin.math.expm1(-travel / ${pull.fadeDistance}f)
    val page = lerp(preview, 1f, settle)
    feed.y = (129f + 72f*header + 25f*navFade + travel)*unit
    guide.y = (66f + 75f*header + 25f*navFade)*unit
    invitation.y = (148f + travel)*unit
    gradient.y = (116f + travel)*unit
    guide.visibility = if (d < ${pull.enter}f) View.VISIBLE else View.INVISIBLE
    invitation.visibility = if (d >= ${pull.enter}f) View.VISIBLE else View.INVISIBLE
    guideLabel.text = if (d < 72f) "游戏爱好者都在快爆" else "继续下拉进入二楼"
    listOf(titleBar, searchBar, newBadge).forEach { it.alpha = 1f-navFade }
    val edge = (feed.y - 78f*unit).coerceAtLeast(0f)
    val bottom = floor.height.toFloat()
    floor.setFade(lerp((edge-${pull.feather}f*unit).coerceAtLeast(0f), bottom, settle),
                  lerp(edge, bottom, settle))
    floor.visibility = if (page > 0f) View.VISIBLE else View.INVISIBLE
    home.visibility = if (settle < 1f) View.VISIBLE else View.INVISIBLE
    floor.alpha = page
    home.alpha = 1f-settle
}
fun resetHome() {
    revision++
    animator?.cancel()
    distance = 0f
    draw(0f)
}
container.setOnTouchListener { _, e ->
    when (e.actionMasked) {
        MotionEvent.ACTION_DOWN -> {
            revision++
            animator?.cancel()
            pointer = e.getPointerId(0)
            startY = e.y
            startDistance = distance
        }
        MotionEvent.ACTION_MOVE, MotionEvent.ACTION_UP, MotionEvent.ACTION_POINTER_UP -> {
            val i = e.findPointerIndex(pointer)
            if (i < 0 || (e.actionMasked == MotionEvent.ACTION_POINTER_UP && e.actionIndex != i))
                return@setOnTouchListener true
            distance = (startDistance+(e.getY(i)-startY)/unit).coerceAtLeast(0f)
            draw(distance)
            if (e.actionMasked != MotionEvent.ACTION_MOVE) {
                pointer = -1
                val release = distance
                val enter = effectivePull(release) >= ${pull.enter}f
                val run = revision
                if (!enter && release >= 12f) guideLabel.text = "正在刷新"
                container.postDelayed({
                    if (run == revision) {
                        animator = ValueAnimator.ofFloat(0f,1f).apply {
                            duration = if (enter) ${pull.settleMs}L else 160L
                            interpolator = PathInterpolator(0f,0f,0.58f,1f)
                            addUpdateListener {
                                val t = it.animatedValue as Float
                                if (enter) {
                                    draw(release,t)
                                } else {
                                    distance = release*(1f-t)
                                    draw(distance)
                                }
                            }
                            start()
                        }
                    }
                }, if (!enter && release >= 12f) 320L else 0L)
            }
        }
        MotionEvent.ACTION_CANCEL -> { pointer = -1; resetHome() }
    }
    true
}

// floor 使用此容器。保持容器透明，渐隐带仅作用于二楼内容。
class PreviewFloor(context: Context, attrs: AttributeSet?) : FrameLayout(context, attrs) {
    private val mask = Paint().apply { xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_IN) }
    private var lastTop = -1f
    private var lastEnd = -1f
    fun setFade(top: Float, end: Float) {
        if (top == lastTop && end == lastEnd) return
        lastTop = top
        lastEnd = end
        mask.shader = if (end <= top) null else LinearGradient(
            0f, top, 0f, end, Color.BLACK, Color.TRANSPARENT, Shader.TileMode.CLAMP)
        invalidate()
    }
    override fun draw(canvas: Canvas) {
        if (mask.shader == null) { super.draw(canvas); return }
        val layer = canvas.saveLayer(0f, 0f, width.toFloat(), height.toFloat(), null)
        super.draw(canvas)
        canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), mask)
        canvas.restoreToCount(layer)
    }
}`;
}
function androidSnippet(s) {
  if (s.from < 6) return androidDragSnippet();
  return `// Android View · 从二楼上划或点返回，复用手势参考代码里的 draw()。
val origin = distance
home.visibility = View.VISIBLE
ValueAnimator.ofFloat(1f, 0f).apply {
    duration = ${Math.round(s.ms)}L
    interpolator = TimeInterpolator { t ->
        if (t >= 1f) 1f else (1.0 - (1.0 + 7.0*t) * kotlin.math.exp(-7.0*t)).toFloat()
    }
    addUpdateListener {
        val remaining = it.animatedValue as Float
        distance = origin * remaining
        draw(distance, remaining)
    }
    start()
}`;
}
function renderCode(){
  const s=scenes[selected];
  $("filename").textContent=codeTab==="web"?"app.js · 当前场景配置及实际执行函数":"Kotlin · Android View 实现参考（未编译）";
  copyText.textContent=codeTab==="android"?androidSnippet(s):[
    "// app.js · "+s.name,
    JSON.stringify(s,null,2),
    "// 原稿起止坐标（dp）与透明度",
    JSON.stringify(positions[s.from]),JSON.stringify(positions[s.to]),
    "// 自动重播场景配置",play.toString(),animateTo.toString(),sample.toString(),applyPose.toString(),
    "// 手势触发与自动衔接",JSON.stringify(pull),effectivePull.toString(),rawPull.toString(),previewPose.toString(),progressBetween.toString(),drawPull.toString(),beginGesture.toString(),updateGesture.toString(),finishGesture.toString(),settleRelease.toString()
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
