'use strict';
const concepts = new Map([
  ['爆妹A', ['快爆懂~爱在游戏冲浪的你', '爆妹踩着滑板从下方冲出，指向屏幕前的你，回应上方的品牌口号。',
    '漫画版用速度线和亮色轨迹加强冲刺的力量感，让画面带一点竞技气氛。',
    '插画版收起大面积底色，留下星形和弧线，让视线更集中在爆妹的表情和手势上。']],
  ['爆妹B', ['爆妹带你穿梭游戏宇宙', '爆妹向玩家伸出手，前倾的身体和脚下的滑板一起冲向画面外。',
    '浅色版用渐变和大面积留白衬托伸出的手，底部集中呈现品牌标识。',
    '黑绿版让滑板越过荧光绿大字和黑色斜切色块的边界，用几何背景衬出向前冲的动势。']],
  ['爆妹C', ['一跃而起，活力满满', '爆妹迎面跃起，绿色手柄和散落的游戏图标把视线引向角色，四周留白让动作更轻快。']],
  ['爆妹D', ['坐在游戏世界的入口', '绿色三角形像一扇游戏入口。爆妹坐在边缘，身旁的小道具让几何图形有了空间感。']],
  ['爆妹E', ['冒险途中的夏日小憩', '把蓝天、灯塔和城堡收进一小片圆形风景里，爆妹坐在前景，像在冒险途中停下来休息。']],
  ['千禧风Y2K元气少女', ['爆妹的千禧年贴纸簿', '用高饱和撞色、电子图形和贴纸拼出千禧年的复古感，让爆妹像在展示自己的穿搭和收藏。']],
  ['黑绿机能时装秀风', ['黑绿机能，爆妹的个人秀场', '把启动页当作爆妹的秀场。黑色拉出服装轮廓，快爆绿点亮机能细节，让她展现可爱之外的酷帅和自信。']],
  ['粉黑街机小恶魔', ['街机挑战，可爱但不好惹', '粉色的甜和黑色的叛逆放在一起，配上街机挑战的姿势，表现爆妹“可爱但不好惹”的一面。']],
  ['巨型手机界面游戏感', ['从手机屏幕里跳出来', '放大并倾斜手机，把界面元素拆到屏幕内外。爆妹穿过层层悬浮的图标，像从游戏里跳了出来。']],
  ['夏日海岛水手游戏风', ['换上水手装，去海岛度夏', '海蓝色和水手装带来清凉的假日气息，适合夏季活动、暑期游戏推荐和假期主题。']],
  ['游戏甜品派对 复古风', ['甜品派对与复古唱片', '用两组道具切换气氛。一组用糖果和甜点围出明亮的派对，另一组让爆妹坐在唱片机旁，像一张复古唱片封面。']],
  ['潮流涂鸦城市风', ['把城市变成涂鸦墙', '把城市街景变成爆妹的涂鸦墙，用自由的笔触和鲜明的色块表达玩家个性，适合潮流活动和社区共创。']],
  ['3D粘土风', ['黏土小岛，从晴空到月夜', '把爆妹和小岛捏成一座微缩模型。圆润的黏土造型贯穿整组，光线从晴空变成月色，灯塔也跟着亮起来。']]
]);

const idea = document.getElementById('idea');
const brief = document.getElementById('brief');
idea.addEventListener('click', () => {
  brief.hidden = !brief.hidden;
  idea.setAttribute('aria-expanded', String(!brief.hidden));
});

function renderConcept(group, category) {
  document.getElementById('trends').hidden = group !== 'theme' || category !== 'all';
  document.getElementById('research-link').href = 'research.html?' + new URLSearchParams({group, category});
  const box = document.getElementById('concept');
  const entry = concepts.get(category.trim().replace(/\s+/g, ' '));
  const heading = document.getElementById('section-title');
  heading.classList.toggle('has-theme', !!entry);
  heading.textContent = entry ? entry[0] : (category === 'all' ? '全部作品' : category);
  box.hidden = !entry;
  if (!entry) return;
  const [, intro, ...notes] = entry;
  box.querySelector('p').textContent = intro;
  const details = box.querySelector('details');
  details.open = false;
  details.hidden = !notes.length;
  details.querySelector('div').replaceChildren(...notes.map(text => {
    const p = document.createElement('p');
    p.textContent = text;
    return p;
  }));
}
