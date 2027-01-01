/* Fit Scan page logic: viewer, results, size advice, shop chart check. */
{
  const $ = id => document.getElementById(id);
  const hooks = {}; const hook = (k, ...a) => { if (hooks[k]) try { hooks[k](...a); } catch (e) { console.error(e); } };

  /* ---------- words ---------- */
  const T = {
    en: {
      sub: 'Scan your child with an iPhone, get the t-shirt size', load: 'Load a scan file', demo: 'Try a sample body',
      files: 'OBJ, GLB, STL or PLY from a LiDAR scanning app. The scan stays on your phone.', another: 'Another scan',
      best: 'Best t-shirt size', copy: 'Copy measurements', copied: 'Copied', copyFail: 'Copy did not work here. Select the numbers above instead.',
      shopH: "Check the shop's own size chart", shopP: 'Shops cut differently. Type the garment sizes from the product page: chest width measured flat across, and length from the shoulder to the hem.',
      fitLike: 'He likes it', slim: 'Close', regular: 'Regular', loose: 'Loose',
      cSize: 'Size', cChest: 'Chest flat, cm', cLen: 'Length, cm', cFit: 'Fit for him',
      adjH: 'Fix the scan if a number looks wrong', upL: 'Which way is up', flip: 'Upside down', unitL: 'Scan units', auto: 'Find out by itself',
      knownL: 'His real height in cm (optional, to correct the scale)', radL: 'Body area around him', floL: 'Floor level',
      lvC: 'Chest tape height', lvW: 'Waist tape height', lvH: 'Hip tape height', rerun: 'Measure again', resetLv: 'Reset tape heights',
      howH: 'How to scan him, free',
      s1: 'Use an iPhone with LiDAR: the Pro models from iPhone 12 Pro onwards. Install a free scanning app such as 3d Scanner App, which saves OBJ, GLB, STL and PLY.',
      s2: 'Dress him in a fitted vest or tight top, hair flat, no hat or jacket. Loose clothes make every number bigger.',
      s3: 'Stand him on a clear floor, feet a little apart, arms held out and down like the letter A, so air shows under his arms. Ask him to keep still and breathe normally.',
      s4: 'Walk slowly all the way round him at about one metre, moving the phone from head to feet. Get the top of his head and under his arms.',
      s5: 'In the app, crop away the room if you can, then export as OBJ (or GLB, STL or PLY) and save it to Files.',
      s6: "Come back here, tap Load a scan file and pick it. Check the height against a wall mark; type his real height above if it's off.",
      manH: 'No scan? Type the numbers from a tape measure', mH: 'Height, cm', mC: 'Chest, cm (round, under the arms)', mW: 'Waist, cm (optional)', mL: 'Neck base to crotch, cm (optional)', mGo: 'Find the size',
      chartH: 'The size chart used here', chartP: "Body measurements per size from the NEXT boys size guide. Many Asian shops label kids' sizes by height (100, 110, 120 and so on), and the page gives that label too.",
      cAge: 'Age', cHeight: 'Height', cChest2: 'Chest', cWaist: 'Waist', chartSrc: 'NEXT older boys sizing guide',
      foot1: 'Nothing is uploaded: the file is read and measured inside this page on your phone.',
      foot2: 'A good LiDAR scan is usually within about 1 to 2 cm. Measure twice and compare if a size is close.',
      reading: 'Reading the file…', measuring: 'Measuring…', done: 'Measured. Drag to turn the body, pinch to zoom.',
      height: 'Height', chest: 'Chest', waist: 'Waist', hip: 'Hip', length: 'Shirt length to aim for', shoulder: 'Shoulder width (rough)', neck: 'Neck',
      years: 'years', yr: 'yrs', asia: 'Asian height label', grow: 'Room to grow', snug: 'Fits now', byH: 'By height', byC: 'By chest',
      over: 'He is taller than this chart. Look at teen or adult small sizes.',
      wArms: 'His arms were touching his body, so chest, waist and hip include the arms. The size below goes by height only. Scan again with arms held out.',
      wOneArm: 'Only one arm was clear of the body. Check the chest number, or scan again with both arms out.',
      wLegs: 'His legs were close together, so the crotch line is estimated. Shirt length may be a few cm off.',
      wShort: 'This looks very short for a standing child. Check which way is up, or the units.',
      wNone: 'No body found in this file. Try another export, or turn the body area slider up.',
      wSample: 'This is a made-up sample body, not a real child.',
      tight: 'Too tight', snugF: 'Snug', good: 'Good fit', big: 'Big', short: 'short', long: 'long', okLen: 'length good', bestRow: 'Best pick',
      ideal: 'For him: chest about {c} cm around the garment and length about {l} cm.',
      svgC: 'chest', svgW: 'waist',
      photoGo: 'Use 2 photos instead', phH: 'Photo scan with the iPhone camera', phP: 'Two photos and his real height. Rougher than a LiDAR scan, usually within 3 to 5 cm.',
      ph1: 'Stand him against a plain wall in a fitted top. Hold the phone upright at his belly height, 2 to 3 metres away, with space above his head and below his feet.',
      ph2: 'Front photo: facing you, feet a little apart, arms out and down like the letter A.',
      ph3: 'Side photo: same spot, turned a quarter turn, arms straight down by his sides.',
      pH: 'His real height in cm', pfBtn: 'Front photo', psBtn: 'Side photo', pGo: 'Measure the photos',
      pNeedH: 'Type his real height first.', pNeed2: 'Add both photos first.', pLoad: 'Loading the body finder (about 12 MB, first time only)…',
      pWork: 'Finding his outline…', pNone: 'No child found in the {w} photo. Take it again with his whole body in the picture.',
      pFront: 'front', pSide: 'side', pDone: 'Measured from the photos. The yellow lines show where the tape went.',
      pFail: 'The body finder could not start on this phone: {e}',
      wPhoto: 'Measured from photos, so expect about 3 to 5 cm either way. A LiDAR scan is closer.',
      wSide: 'The side photo does not look side-on, or was taken from a different distance. Take both from the same spot.',
      nowH: 'Most exact: a t-shirt that fits him well now', nowP: 'Lay it flat and measure across the chest, 1 cm below the armholes, and from the shoulder at the collar down to the hem. Shop charts measure the same way, so this compares like with like.',
      nowC: 'His shirt: chest flat, cm', nowL: 'His shirt: length, cm',
      smaller: 'Smaller than his shirt', same: 'Same as his shirt', roomier: 'A little roomier', muchBig: 'Much bigger',
      nowIdeal: 'Matching his shirt: chest flat about {c} cm, length about {l} cm or a bit more.',
      pClear: 'Start over', pMore: 'For a closer number, take 3 pairs of photos. Each time you measure a new pair, the page keeps the middle value.',
      pRuns: '{n} photo pairs so far. Chest readings {a} to {b} cm; the page uses the middle one.',
      pSpread: 'The photo pairs differ by {d} cm on the chest. Take another pair, or check with a tape.',
      between: 'Within the error of this method, his chest could fit anything from {a} to {b}. Use a t-shirt that fits him now to decide, or pick {b}.',
      easyMode: 'Easy mode', measGo: "Use Apple's Measure app", mHd: 'Measure app helper',
      mIntro: 'The Measure app is best at straight lines between two clear points, 0.5 to 3 metres away. These tricks give it clear points to hit on a child.',
      t1: 'Put small stickers or masking tape on his top first: both shoulder tips, the base of his neck at the side, and where the hem should end. Measure snaps to a visible mark far more easily than to skin.',
      t2: 'For chest and waist, use two flat books or boxes as a caliper: hold one against each side, level with his armpits, and measure between the books. For depth, stand his back against a wall, hold a book flat on his chest, and measure from the wall to the book.',
      t3: 'Hold the phone still, let the dot settle on the mark, then tap the plus button. Move slowly to the second mark.',
      t4: 'Measure each line 3 times. The page uses the middle value and warns you if the 3 readings disagree.',
      mUnits: 'Type every number in cm.',
      m1: 'Height', m1d: 'Point the phone at his whole body, head to feet. Measure shows his height by itself on LiDAR iPhones.',
      m2: 'Shoulder width', m2d: 'Across his back, from one shoulder-tip sticker to the other.',
      m3: 'Shirt length', m3d: 'From the sticker at the side of his neck, straight down the front to where the hem should end.',
      m4: 'Chest width', m4d: 'Between the two books held against his sides, level with his armpits.',
      m5: 'Chest depth', m5d: 'Back against the wall, from the wall to a book flat on his chest, same height.',
      m6: 'Waist width (optional)', m6d: 'Between the books at his belly button.',
      m7: 'Waist depth (optional)', m7d: 'Wall to book at his belly button.',
      mGo2: 'Work out his size', mNeed: 'Type at least his height, chest width and chest depth.',
      mSpread: '{w}: your 3 readings differ by {d} cm. Measure that line again.',
      mDone: 'Worked out from your Measure app numbers.',
      wMeasure: 'Chest and waist from a width and a depth are a rounder guess, about 2 to 3 cm. The turn-around video or his own shirt is closer.',
      shoulderM: 'Shoulder width',
      videoGo: 'Film him turning (no LiDAR)', vH: 'Turn-around video scan',
      vP: "The closest free way without LiDAR. The page looks at his outline from every side as he turns, and adds up the widths the way a tape goes round him, so it doesn't guess his shape.",
      v1: 'Prop the phone upright at his belly height, 2 to 3 metres away, so his whole body fits with space above his head and below his feet. A plain wall behind him helps.',
      v2: 'Fitted top. Hands behind his head, elbows out, so his arms stay clear of his chest, waist and hips.',
      v3: 'Start recording, then ask him to turn slowly on the spot, one full turn in about 10 to 15 seconds, with small steps. Keep the phone still.',
      vBtn: 'Record or choose the video', vRead: 'Reading the video…', vProg: 'Looking at frame {i} of {n}…',
      vDone: 'Measured from {n} frames of the video ({d} degrees of turning). The yellow lines show the tape heights.',
      vBadVideo: 'This video could not be read here. Try recording again in the Camera app, then choose it.',
      vTurn: 'I could not see him turn. Film one slow full turn with the phone kept still.',
      vFrames: 'Too few frames showed his whole body. Keep all of him in the picture from head to feet.',
      wVideo: 'Measured from a turn-around video. On a test body it came within about 1 cm, but a real child moves, so measure twice if a size is close.',
      wArmsOut: 'His arms were out to the sides, which adds to the numbers. Film again with his hands behind his head.',
      wHalf: 'He turned less than a full turn, so some sides were guessed. A full slow turn is more exact.',
      wLenEst: 'Shirt length is estimated from his height. Use the 2-photo scan or his own shirt for a closer length.',
      foot3: 'The photo scan finds his outline with MediaPipe Pose (Apache 2.0), inside the page.', at: 'at', sampleName: 'Sample body'
    },
    zh: {
      sub: '用 iPhone 扫描孩子身体，选对 T 恤尺码', load: '载入扫描文件', demo: '试用示例身体',
      files: '支持激光雷达扫描 App 导出的 OBJ、GLB、STL 或 PLY。文件只留在你的手机上。', another: '换一个扫描',
      best: '推荐 T 恤尺码', copy: '复制尺寸', copied: '已复制', copyFail: '这里无法复制，请直接选取上面的数字。',
      shopH: '对照商店自己的尺码表', shopP: '每家剪裁不同。请填入商品页的成衣尺寸：平铺胸宽，以及从肩到下摆的衣长。',
      fitLike: '他喜欢穿得', slim: '合身', regular: '标准', loose: '宽松',
      cSize: '尺码', cChest: '平铺胸宽 cm', cLen: '衣长 cm', cFit: '合不合身',
      adjH: '数字不对时，在这里调整扫描', upL: '哪边朝上', flip: '上下颠倒', unitL: '扫描单位', auto: '自动判断',
      knownL: '他的真实身高 cm（可选，用来校正比例）', radL: '身体范围', floL: '地面高度',
      lvC: '胸围量尺高度', lvW: '腰围量尺高度', lvH: '臀围量尺高度', rerun: '重新测量', resetLv: '恢复量尺高度',
      howH: '免费扫描方法',
      s1: '使用带激光雷达的 iPhone：iPhone 12 Pro 及之后的 Pro 机型。安装免费扫描 App，例如 3d Scanner App，可导出 OBJ、GLB、STL、PLY。',
      s2: '让他穿贴身背心或紧身上衣，头发压平，不戴帽子、不穿外套。宽松衣服会让所有数字变大。',
      s3: '站在空地上，双脚稍微分开，手臂向外向下张开像字母 A，腋下要留出空隙。请他保持不动，正常呼吸。',
      s4: '在约一米外慢慢绕他走一整圈，手机从头扫到脚，记得扫到头顶和腋下。',
      s5: '在 App 里尽量裁掉房间，然后导出 OBJ（或 GLB、STL、PLY）并存到“文件”。',
      s6: '回到这里，点“载入扫描文件”选择它。用墙上的身高记号核对身高，不对就在上面填入真实身高。',
      manH: '没有扫描？用软尺量后填入', mH: '身高 cm', mC: '胸围 cm（腋下一圈）', mW: '腰围 cm（可选）', mL: '颈根到裆部 cm（可选）', mGo: '查尺码',
      chartH: '本页使用的尺码表', chartP: '各尺码的身体尺寸来自 NEXT 男童尺码指南。很多亚洲商店按身高标童装尺码（100、110、120 等），本页也会给出这个标号。',
      cAge: '年龄', cHeight: '身高', cChest2: '胸围', cWaist: '腰围', chartSrc: 'NEXT 男童尺码指南',
      foot1: '不上传任何东西：文件只在你手机上的这个页面里读取和测量。',
      foot2: '好的激光雷达扫描误差通常约 1 到 2 cm。尺码接近时，请扫两次比较。',
      reading: '正在读取文件…', measuring: '正在测量…', done: '测量完成。拖动可旋转身体，双指可缩放。',
      height: '身高', chest: '胸围', waist: '腰围', hip: '臀围', length: '理想衣长', shoulder: '肩宽（粗略）', neck: '颈围',
      years: '岁', yr: '岁', asia: '亚洲身高标号', grow: '留点长大空间', snug: '现在合身', byH: '按身高', byC: '按胸围',
      over: '他比这张表的最大码还高，请看青少年或成人小码。',
      wArms: '他的手臂贴着身体，所以胸围、腰围、臀围把手臂也算进去了。下面的尺码只按身高推荐。请张开手臂再扫一次。',
      wOneArm: '只有一只手臂离开身体。请核对胸围，或张开双臂再扫一次。',
      wLegs: '他的双腿靠得太近，裆部高度是估算的，衣长可能差几厘米。',
      wShort: '对站着的孩子来说这太矮了。请检查哪边朝上或单位。',
      wNone: '这个文件里找不到身体。试试别的导出格式，或把“身体范围”调大。',
      wSample: '这是虚构的示例身体，不是真实的孩子。',
      tight: '太紧', snugF: '偏紧', good: '合身', big: '偏大', short: '偏短', long: '偏长', okLen: '长度合适', bestRow: '最佳选择',
      ideal: '适合他的成衣：胸围约 {c} cm，衣长约 {l} cm。',
      svgC: '胸围', svgW: '腰围',
      photoGo: '改用 2 张照片', phH: '用 iPhone 相机拍照测量', phP: '两张照片加上他的真实身高。比激光雷达扫描粗略，误差通常在 3 到 5 cm。',
      ph1: '让他穿贴身上衣，站在素色墙前。手机竖拿，放在他肚子的高度，距离 2 到 3 米，头顶和脚下都要留空间。',
      ph2: '正面照：面向你，双脚稍分开，手臂向外向下张开像字母 A。',
      ph3: '侧面照：同一位置转 90 度，手臂自然垂在身体两侧。',
      pH: '他的真实身高 cm', pfBtn: '正面照', psBtn: '侧面照', pGo: '测量照片',
      pNeedH: '请先填入他的真实身高。', pNeed2: '请先加入两张照片。', pLoad: '正在载入身体识别（约 12 MB，只需第一次）…',
      pWork: '正在找出身体轮廓…', pNone: '在{w}照片里找不到孩子。请拍下他的全身再试一次。',
      pFront: '正面', pSide: '侧面', pDone: '已用照片测量完成。黄线是量尺的位置。',
      pFail: '这部手机无法启动身体识别：{e}',
      wPhoto: '这是用照片测的，误差约正负 3 到 5 cm。激光雷达扫描更准。',
      wSide: '侧面照看起来不是正侧面，或拍摄距离不同。请在同一位置拍两张。',
      nowH: '最准确：用他现在穿着合身的 T 恤', nowP: '把衣服平铺，在腋下 1 cm 处量胸宽，再从领口旁的肩线量到下摆。商店尺码表也是这样量的，所以能直接对比。',
      nowC: '他的衣服：平铺胸宽 cm', nowL: '他的衣服：衣长 cm',
      smaller: '比他的衣服小', same: '和他的衣服一样', roomier: '稍微宽一点', muchBig: '大很多',
      nowIdeal: '对照他的衣服：平铺胸宽约 {c} cm，衣长约 {l} cm 或稍长。',
      pClear: '重新开始', pMore: '想更准，就拍 3 组照片。每测一组新照片，页面会取中间值。',
      pRuns: '目前 {n} 组照片。胸围读数 {a} 到 {b} cm，页面采用中间值。',
      pSpread: '几组照片的胸围相差 {d} cm。请再拍一组，或用软尺核对。',
      between: '在这个方法的误差范围内，他的胸围可能适合 {a} 到 {b}。请用他现在合身的 T 恤来决定，或选 {b}。',
      easyMode: '简单模式', measGo: '用苹果“测距仪”App', mHd: '测距仪 App 助手',
      mIntro: '测距仪 App 最擅长量两个清楚点之间的直线，距离 0.5 到 3 米。下面的小技巧让它在孩子身上找到清楚的点。',
      t1: '先在他衣服上贴小贴纸或纸胶带：两边肩尖、脖子侧边的颈根，以及下摆想到的位置。测距仪对准看得见的记号比对准皮肤容易得多。',
      t2: '量胸和腰时，用两本平书或纸盒当卡尺：在腋下高度各贴住一侧，量两本书之间的距离。量厚度时，让他背靠墙，把书平贴在胸前，量墙到书的距离。',
      t3: '手机拿稳，让圆点停在记号上，再按加号。慢慢移到第二个记号。',
      t4: '每条线量 3 次。页面取中间值，3 次相差太大会提醒你。',
      mUnits: '所有数字都用 cm 填写。',
      m1: '身高', m1d: '手机对准他全身，从头到脚。有激光雷达的 iPhone 会自动显示身高。',
      m2: '肩宽', m2d: '在背后，从一边肩尖贴纸到另一边。',
      m3: '衣长', m3d: '从脖子侧边的贴纸，沿前面直直往下到下摆想到的位置。',
      m4: '胸宽', m4d: '腋下高度，两本贴住身体两侧的书之间。',
      m5: '胸厚', m5d: '背靠墙，从墙到平贴胸前的书，同样高度。',
      m6: '腰宽（可选）', m6d: '肚脐高度，两本书之间。',
      m7: '腰厚（可选）', m7d: '肚脐高度，墙到书。',
      mGo2: '算出尺码', mNeed: '请至少填入身高、胸宽和胸厚。',
      mSpread: '{w}：你 3 次读数相差 {d} cm，请重量这条线。',
      mDone: '已用测距仪的数字算出。',
      wMeasure: '用宽度和厚度推算的胸围、腰围比较粗略，误差约 2 到 3 cm。转身视频或他自己的衣服更准。',
      shoulderM: '肩宽',
      videoGo: '拍他转一圈（不需激光雷达）', vH: '转身视频测量',
      vP: '不用激光雷达时最准的免费方法。他转身时，页面从每个角度看他的轮廓，像软尺绕一圈那样把宽度加起来，不用猜身形。',
      v1: '把手机竖着固定在他肚子的高度，距离 2 到 3 米，拍进全身，头顶和脚下留空间。背后是素色墙更好。',
      v2: '穿贴身上衣。双手放在脑后，手肘向外，让手臂离开胸、腰、臀。',
      v3: '开始录像，请他在原地小步慢慢转一整圈，约 10 到 15 秒。手机保持不动。',
      vBtn: '录像或选择视频', vRead: '正在读取视频…', vProg: '正在看第 {i} 帧，共 {n} 帧…',
      vDone: '已用视频的 {n} 帧测量（转了 {d} 度）。黄线是量尺的高度。',
      vBadVideo: '这里读不了这个视频。请用相机 App 重新录，再选择它。',
      vTurn: '看不出他有转身。请拍他慢慢转一整圈，手机保持不动。',
      vFrames: '能看到全身的帧太少。请让他从头到脚都在画面里。',
      wVideo: '这是用转身视频测的。测试身体误差约 1 cm，但真实的孩子会动，尺码接近时请测两次。',
      wArmsOut: '他的手臂向两侧张开，会让数字变大。请让他双手放在脑后再拍一次。',
      wHalf: '他转不到一整圈，部分角度是推算的。慢慢转一整圈会更准。',
      wLenEst: '衣长是按身高估算的。用两张照片测量或他自己的衣服会更准。',
      foot3: '照片测量用 MediaPipe Pose（Apache 2.0）在页面内找出轮廓。', at: '高度', sampleName: '示例身体'
    }
  };
  let saved = null;
  try { saved = localStorage.getItem('fitscan-lang'); } catch (e) {}
  let lang = saved || ((navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en');
  const t = k => (T[lang] && T[lang][k]) || T.en[k] || k;
  function applyLang() {
    document.documentElement.lang = lang === 'zh' ? 'zh' : 'en';
    document.querySelectorAll('[data-t]').forEach(e => { e.textContent = t(e.dataset.t); });
    $('lang').textContent = lang === 'zh' ? 'English' : '中文';
    if (state.body && !state.manual) { measureLevels(); status(t('done')); } else if (state.manual) showResults();
    drawChart();
  }

  /* ---------- size chart: NEXT older boys body sizes ---------- */
  const CHART = [
    [3, 98, 55, 53], [4, 104, 57, 54], [5, 110, 59, 55], [6, 116, 61, 57], [7, 122, 63, 58], [8, 128, 67, 60], [9, 134, 70, 62],
    [10, 140, 73, 64], [11, 146, 76, 66], [12, 152, 79, 68], [13, 158, 82, 70], [14, 164, 86, 72], [15, 170, 89, 74], [16, 176, 92, 76]
  ];
  function drawChart() {
    $('chartT').tBodies[0].innerHTML = CHART.map(r => `<tr><td>${r[0]} ${t('yr')}</td><td>${r[1]} cm</td><td>${r[2]} cm</td><td>${r[3]} cm</td></tr>`).join('');
  }
  function sizeFor(hcm, ccm) {
    const iH = CHART.findIndex(r => r[1] >= hcm - 1);
    const iC = ccm ? CHART.findIndex(r => r[2] >= ccm - 0.5) : -2;
    const hi = iH < 0 ? CHART.length : iH, ci = iC === -2 ? -1 : (iC < 0 ? CHART.length : iC);
    const pick = Math.max(hi, ci);
    /* height a chest of this size would usually go with */
    let eff = hcm;
    if (ccm) {
      for (let i = 0; i + 1 < CHART.length; i++) {
        const a = CHART[i], b = CHART[i + 1];
        if (ccm >= a[2] && ccm <= b[2]) { eff = Math.max(eff, a[1] + (ccm - a[2]) / (b[2] - a[2]) * (b[1] - a[1])); break; }
        if (ccm > CHART[CHART.length - 1][2]) eff = Math.max(eff, 180);
      }
    }
    const asia = Math.max(90, Math.round(eff / 10) * 10);
    return { hi, ci, pick, asia };
  }
  const sizeName = i => i >= CHART.length ? '–' : `${CHART[i][0]} ${t('years')}`;

  /* ---------- 3D viewer ---------- */
  const cv = $('cv');
  let renderer = null, scene, camera, bodyObj = null, rings = [], cam = { th: 0.6, ph: 0.12, d: 2.6, ty: 0.65 }, spin = true, need = true;
  function initGL() {
    if (renderer) return true;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    } catch (e) { renderer = null; return false; }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(35, 1, 0.01, 50);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x2a3f9e, 0.9));
    const d1 = new THREE.DirectionalLight(0xffffff, 0.8); d1.position.set(2, 3, 2); scene.add(d1);
    const d2 = new THREE.DirectionalLight(0xbfd0ff, 0.4); d2.position.set(-2, 1, -2); scene.add(d2);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(0.55, 48), new THREE.MeshBasicMaterial({ color: 0x3b5df0, transparent: true, opacity: 0.55 }));
    floor.rotation.x = -Math.PI / 2; scene.add(floor);
    new ResizeObserver(() => { need = true; }).observe(cv);
    controls();
    requestAnimationFrame(loop);
    return true;
  }
  function controls() {
    const pts = new Map(); let last = null, pinch = null;
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); spin = false; last = [e.clientX, e.clientY]; });
    cv.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) cam.d = Math.min(6, Math.max(0.6, cam.d * pinch / d));
        pinch = d;
      } else if (last) {
        cam.th -= (e.clientX - last[0]) * 0.01;
        cam.ph = Math.min(1.3, Math.max(-0.6, cam.ph + (e.clientY - last[1]) * 0.006));
        last = [e.clientX, e.clientY];
      }
      need = true;
    });
    const up = e => { pts.delete(e.pointerId); pinch = null; last = pts.size ? [...pts.values()][0] : null; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); cam.d = Math.min(6, Math.max(0.6, cam.d * (1 + e.deltaY * 0.001))); need = true; }, { passive: false });
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function loop() {
    requestAnimationFrame(loop);
    if (spin && bodyObj && !reduce) { cam.th += 0.004; need = true; }
    if (!need) return;
    need = false;
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    camera.position.set(Math.sin(cam.th) * Math.cos(cam.ph) * cam.d, cam.ty + Math.sin(cam.ph) * cam.d, Math.cos(cam.th) * Math.cos(cam.ph) * cam.d);
    camera.lookAt(0, cam.ty, 0);
    renderer.render(scene, camera);
    placeTags(w, h);
  }
  function placeTags(w, h) {
    const box = $('tags');
    const v = new THREE.Vector3();
    for (const r of rings) {
      if (!r.tag) continue;
      /* label at the ring point that faces right on screen */
      let best = null, bx = -Infinity;
      for (const p of r.pts) { v.set(p[0], r.h, p[1]).project(camera); if (v.x > bx) { bx = v.x; best = [v.x, v.y]; } }
      if (!best) continue;
      r.tag.style.left = ((best[0] + 1) / 2 * w) + 'px';
      r.tag.style.top = ((1 - best[1]) / 2 * h) + 'px';
    }
    if (!box.childElementCount) for (const r of rings) if (r.tag) box.appendChild(r.tag);
  }
  function showBody(body) {
    if (!initGL()) return;
    if (bodyObj) { scene.remove(bodyObj); bodyObj.geometry.dispose(); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(body.v, 3));
    if (!body.points) {
      g.setIndex(new THREE.BufferAttribute(body.t, 1));
      g.computeVertexNormals();
      bodyObj = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xf4f1ec, roughness: 0.8, side: THREE.DoubleSide }));
    } else {
      bodyObj = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.006 }));
    }
    scene.add(bodyObj);
    cam.ty = body.H * 0.52; cam.d = Math.max(1.4, body.H * 2.1); cam.ph = 0.12;
    need = true;
  }
  function setRings(list) {
    for (const r of rings) { scene.remove(r.line); r.line.geometry.dispose(); }
    rings = []; $('tags').innerHTML = '';
    for (const it of list) {
      if (!it.hull || it.hull.length < 3) continue;
      /* a flat tape 1 cm tall, sitting just outside the skin */
      let cx = 0, cz = 0; for (const p of it.hull) { cx += p[0]; cz += p[1]; } cx /= it.hull.length; cz /= it.hull.length;
      const arr = [], ix = [], n = it.hull.length, half = 0.005;
      for (const p of it.hull) {
        const dx = p[0] - cx, dz = p[1] - cz, d = Math.hypot(dx, dz) || 1, x = p[0] + dx / d * 0.004, z = p[1] + dz / d * 0.004;
        arr.push(x, it.h - half, z, x, it.h + half, z);
      }
      for (let i = 0; i < n; i++) { const a = i * 2, b = ((i + 1) % n) * 2; ix.push(a, b, a + 1, b, b + 1, a + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); g.setIndex(ix);
      const line = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: it.color, side: THREE.DoubleSide }));
      scene.add(line);
      let tag = null;
      if (it.label) { tag = document.createElement('div'); tag.className = 'tag' + (it.color === 0xffffff ? ' b' : ''); tag.textContent = it.label; }
      rings.push({ line, h: it.h, pts: it.hull, tag });
    }
    need = true;
  }

  /* ---------- state ---------- */
  const state = { mesh: null, name: '', body: null, lm: null, lv: {}, manual: null, sample: false, ease: 10 };
  function opts() {
    const up = document.querySelector('#up button[aria-pressed=true]:not([data-v=flip])');
    const o = { up: up ? up.dataset.v : 'y', flip: $('up').querySelector('[data-v=flip]').getAttribute('aria-pressed') === 'true', unit: $('unit').value };
    const kh = parseFloat($('knownH').value); if (kh > 50 && kh < 210) o.knownHeight = kh;
    const fl = parseFloat($('flo').value); if (fl) o.floorNudge = fl / 100;
    if (state.radTouched && state.body) o.crop = { cx: state.body.auto.cx, cz: state.body.auto.cz, r: parseFloat($('rad').value) / 100 };
    return o;
  }
  const status = s => { $('status').textContent = s; };

  function run() {
    if (!state.mesh) return;
    status(t('measuring'));
    setTimeout(() => {
      try {
        const body = FitMeasure.measure(state.mesh, opts());
        state.body = body; state.manual = null;
        if (!body.v.length || body.H < 0.2) throw new Error(t('wNone'));
        state.lv = {};
        const L = body.lm;
        $('rad').value = Math.round(body.crop.r * 100); $('radV').textContent = Math.round(body.crop.r * 100) + ' cm';
        for (const [id, k] of [['lvC', 'chestH'], ['lvW', 'waistH'], ['lvH', 'hipH']]) {
          const e = $(id); e.max = Math.round(body.H * 200) / 2; e.value = (L[k] * 100).toFixed(1); $(id + 'V').textContent = (L[k] * 100).toFixed(1) + ' cm';
        }
        showBody(body);
        measureLevels();
        $('empty').classList.add('hidden'); $('tools').classList.remove('hidden');
        status(t('done'));
      } catch (err) {
        console.error(err);
        status(err.message || String(err));
      }
    }, 30);
  }

  /* landmark girths, with any heights the parent moved by hand */
  function measureLevels() {
    const b = state.body, L = Object.assign({}, b.lm);
    const pick = (id, k, key) => {
      const hv = parseFloat($(id).value) / 100;
      if (Math.abs(hv - L[k]) > 0.004) { const g = b.girthAt(hv); if (g) { L[key] = g.per; L[k] = hv; } }
    };
    pick('lvC', 'chestH', 'chest'); pick('lvW', 'waistH', 'waist'); pick('lvH', 'hipH', 'hip');
    state.lm = L;
    const ring = (h, color, label) => { const g = b.girthAt(h); return g ? { h, hull: g.hull, color, label } : null; };
    const cm = x => Math.round(x * 100);
    setRings([
      ring(L.chestH, 0xffd23f, `${t('chest')} ${cm(L.chest)}`),
      ring(L.waistH, 0xffd23f, `${t('waist')} ${cm(L.waist)}`),
      ring(L.hipH, 0xffd23f, `${t('hip')} ${cm(L.hip)}`),
      ring(L.neckBase, 0xffffff, null)
    ].filter(Boolean));
    showResults();
  }

  /* ---------- results ---------- */
  function showResults() {
    let H, C, W, Hp, torso, sh, nk, flags = [];
    if (state.manual) { ({ H, C, W, Hp, torso } = state.manual); flags = (state.manual.flags || []).slice(); }
    else {
      const L = state.lm, k = 100;
      H = L.height * k; C = L.chest * k; W = L.waist * k; Hp = L.hip * k; torso = L.torso * k; sh = L.shoulder * k; nk = L.neckGirth * k;
      flags = L.flags.slice();
    }
    const armsBad = flags.includes('arms');
    const s = sizeFor(H, armsBad ? 0 : C);
    $('result').classList.remove('hidden');
    $('adjSec').classList.toggle('hidden', !state.lm || !!state.manual);
    if (s.pick >= CHART.length) { $('bestSize').textContent = '176+'; $('bestSub').textContent = t('over'); $('bestList').innerHTML = ''; }
    else {
      const r = CHART[s.pick];
      $('bestSize').textContent = `${r[0]} ${t('yr')} · ${r[1]}`;
      $('bestSub').textContent = `${t('asia')}: ${s.asia}`;
      const items = [];
      items.push(`${t('byH')}: ${sizeName(s.hi)}`);
      if (s.ci >= 0) items.push(`${t('byC')}: ${sizeName(s.ci)}`);
      if (s.pick + 1 < CHART.length) items.push(`${t('grow')}: ${CHART[s.pick + 1][0]} ${t('yr')} · ${CHART[s.pick + 1][1]} (${t('asia')} ${s.asia + 10})`);
      $('bestList').innerHTML = items.map(x => `<li>${esc(x)}</li>`).join('');
    }
    const f = x => x ? x.toFixed(1) + ' cm' : '–';
    const tiles = [[t('height'), H, false], [t('chest'), C, true], [t('waist'), W, true]];
    if (Hp) tiles.push([t('hip'), Hp, true]);
    if (torso) tiles.push([t('length'), torso + 2, false]);
    if (nk) tiles.push([t('neck'), nk, false]);
    if (state.manual && state.manual.sh) tiles.push([t('shoulderM'), state.manual.sh, false]);
    $('meas').innerHTML = tiles.map(([n, v, ring]) => `<div class="m"><span>${ring ? '<i></i>' : ''}${esc(n)}</span><b>${f(v)}</b></div>`).join('');
    const w = [];
    if (state.sample) w.push(t('wSample'));
    if (state.manual && state.manual.photo) w.push(t('wPhoto'));
    if (state.manual && state.manual.video) w.push(t('wVideo'));
    if (state.manual && state.manual.meas) { w.push(t('wMeasure')); for (const x of state.manual.spread || []) w.push(x); }
    if (flags.includes('armsOut')) w.push(t('wArmsOut'));
    if (flags.includes('halfTurn')) w.push(t('wHalf'));
    if (flags.includes('lenEst')) w.push(t('wLenEst'));
    if (flags.includes('side')) w.push(t('wSide'));
    if (!armsBad && C) {
      const tol = state.manual ? (state.manual.photo ? 3 : state.manual.video ? 1.5 : state.manual.meas ? 2.5 : 1) : 1.5;
      const lo = sizeFor(H, C - tol).pick, hi = sizeFor(H, C + tol).pick;
      if (lo !== hi && hi < CHART.length) w.push(t('between').replace('{a}', `${CHART[lo][0]} ${t('yr')} · ${CHART[lo][1]}`).replace(/\{b\}/g, `${CHART[hi][0]} ${t('yr')} · ${CHART[hi][1]}`));
    }
    if (armsBad) w.push(t('wArms'));
    if (flags.includes('onearm')) w.push(t('wOneArm'));
    if (flags.includes('legs')) w.push(t('wLegs'));
    if (H && H < 60) w.push(t('wShort'));
    $('warn').innerHTML = w.map(x => `<div>${esc(x)}</div>`).join('');
    state.summary = { H, C: armsBad ? null : C, W: armsBad ? null : W, Hp: armsBad ? null : Hp, torso, s, warn: w.slice() };
    shopCheck();
    hook('result', state.summary);
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- shop chart ---------- */
  const ROWS = 6;
  $('shopT').tBodies[0].innerHTML = Array.from({ length: ROWS }, (_, i) =>
    `<tr id="sr${i}"><td><input id="sz${i}" aria-label="Size ${i + 1}" placeholder="${[110, 120, 130, 140, 150, 160][i]}"></td>` +
    `<td><input id="sc${i}" type="number" inputmode="decimal" step="0.5" aria-label="Chest flat ${i + 1}"></td>` +
    `<td><input id="sl${i}" type="number" inputmode="decimal" step="0.5" aria-label="Length ${i + 1}"></td><td id="sf${i}"></td></tr>`).join('');
  function shopCheck() {
    const nowC = parseFloat($('nowC').value), nowL = parseFloat($('nowL').value);
    if (nowC > 15) return shopByShirt(nowC, nowL > 20 ? nowL : 0);
    const S = state.summary;
    if (!S) { for (let i = 0; i < ROWS; i++) { $('sf' + i).textContent = ''; $('sr' + i).classList.remove('best'); } $('shopIdeal').textContent = ''; return; }
    const E = state.ease, idealL = S.torso ? S.torso + 2 : null;
    $('shopIdeal').textContent = S.C ? t('ideal').replace('{c}', Math.round(S.C + E)).replace('{l}', idealL ? Math.round(idealL) : '–') : '';
    let best = -1;
    for (let i = 0; i < ROWS; i++) {
      const c = parseFloat($('sc' + i).value), l = parseFloat($('sl' + i).value), cell = $('sf' + i);
      $('sr' + i).classList.remove('best');
      if (!(c > 0) || !S.C) { cell.textContent = ''; continue; }
      const d = c * 2 - S.C;
      let fit, cls, okC = false;
      if (d < 3) { fit = t('tight'); cls = 'no'; }
      else if (d < E - 3) { fit = t('snugF'); cls = 'mid'; }
      else if (d <= E + 6) { fit = t('good'); cls = 'ok'; okC = true; }
      else { fit = t('big'); cls = 'mid'; }
      let len = '', okL = true;
      if (l > 0 && idealL) {
        if (l < idealL - 3) { len = t('short'); okL = false; }
        else if (l > idealL + 6) { len = t('long'); }
        else len = t('okLen');
      }
      cell.innerHTML = `<span class="${cls}">${esc(fit)}</span>${len ? ', ' + esc(len) : ''}`;
      if (okC && okL && best < 0) best = i;
    }
    if (best >= 0) { $('sr' + best).classList.add('best'); $('sf' + best).innerHTML += ` · <b>${esc(t('bestRow'))}</b>`; }
  }
  /* compare the shop's garments with a shirt that fits him now: like with like */
  function shopByShirt(fc, fl) {
    $('shopIdeal').textContent = t('nowIdeal').replace('{c}', fc).replace('{l}', fl || '–');
    let best = -1;
    for (let i = 0; i < ROWS; i++) {
      const c = parseFloat($('sc' + i).value), l = parseFloat($('sl' + i).value), cell = $('sf' + i);
      $('sr' + i).classList.remove('best');
      if (!(c > 0)) { cell.textContent = ''; continue; }
      const d = c - fc;
      let fit, cls, ok = false;
      if (d < -1) { fit = t('smaller'); cls = 'no'; }
      else if (d <= 0.5) { fit = t('same'); cls = 'ok'; ok = true; }
      else if (d <= 2.5) { fit = t('roomier'); cls = 'ok'; ok = true; }
      else { fit = t('muchBig'); cls = 'mid'; }
      let len = '', okL = true;
      if (l > 0 && fl) {
        if (l < fl - 1) { len = t('short'); okL = false; } else if (l > fl + 4) len = t('long'); else len = t('okLen');
      }
      cell.innerHTML = `<span class="${cls}">${esc(fit)}</span>${len ? ', ' + esc(len) : ''}`;
      if (ok && okL && best < 0) best = i;
    }
    if (best >= 0) { $('sr' + best).classList.add('best'); $('sf' + best).innerHTML += ` · <b>${esc(t('bestRow'))}</b>`; }
  }
  $('shopT').addEventListener('input', shopCheck);
  $('nowC').addEventListener('input', shopCheck);
  $('nowL').addEventListener('input', shopCheck);
  $('fit').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    $('fit').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
    state.ease = +b.dataset.v; shopCheck();
  });

  /* ---------- loading ---------- */
  $('pick').onclick = () => $('file').click();
  $('reload').onclick = () => $('file').click();
  $('file').addEventListener('change', e => { const f = e.target.files[0]; if (f) loadFile(f); e.target.value = ''; });
  const view = document.querySelector('.view');
  view.addEventListener('dragover', e => e.preventDefault());
  view.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) loadFile(f); });
  function loadFile(f) {
    status(t('reading'));
    const rd = new FileReader();
    rd.onload = () => {
      try {
        state.mesh = FitMeasure.parseFile(f.name, rd.result); state.name = f.name; state.sample = false; state.radTouched = false;
        const ext = f.name.split('.').pop().toLowerCase();
        setUp(ext === 'stl' ? 'z' : 'y');
        run();
      } catch (err) { status(err.message || String(err)); }
    };
    rd.onerror = () => status(String(rd.error));
    rd.readAsArrayBuffer(f);
  }
  $('demo').onclick = () => {
    state.mesh = FitSample.build({ yaw: 25, noise: 0.003 }); state.name = t('sampleName'); state.sample = true; state.radTouched = false;
    setUp('y'); run();
  };
  function setUp(v) { $('up').querySelectorAll('button:not([data-v=flip])').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); }
  $('up').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.v === 'flip') b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
    else setUp(b.dataset.v);
    state.radTouched = false; run();
  });
  $('unit').onchange = run;
  $('rerun').onclick = run;
  $('knownH').addEventListener('change', run);
  $('rad').addEventListener('input', () => { $('radV').textContent = $('rad').value + ' cm'; });
  $('rad').addEventListener('change', () => { state.radTouched = true; run(); });
  $('flo').addEventListener('input', () => { $('floV').textContent = (+$('flo').value).toFixed(1) + ' cm'; });
  $('flo').addEventListener('change', run);
  for (const id of ['lvC', 'lvW', 'lvH']) {
    $(id).addEventListener('input', () => { $(id + 'V').textContent = (+$(id).value).toFixed(1) + ' cm'; if (state.body) measureLevels(); });
  }
  $('resetLv').onclick = () => {
    if (!state.body) return;
    const L = state.body.lm;
    for (const [id, k] of [['lvC', 'chestH'], ['lvW', 'waistH'], ['lvH', 'hipH']]) { $(id).value = (L[k] * 100).toFixed(1); $(id + 'V').textContent = (L[k] * 100).toFixed(1) + ' cm'; }
    measureLevels();
  };
  $('floV').textContent = '0.0 cm';

  /* ---------- manual ---------- */
  $('mGo').onclick = () => {
    const H = parseFloat($('mH').value), C = parseFloat($('mC').value), W = parseFloat($('mW').value), Lg = parseFloat($('mL').value);
    if (!(H > 50)) { $('mH').focus(); return; }
    state.manual = { H, C: C > 30 ? C : 0, W: W > 30 ? W : 0, torso: Lg > 15 ? Lg : 0 };
    state.lm = null; state.sample = false;
    showResults();
    $('result').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  };

  /* ---------- copy ---------- */
  $('copy').onclick = () => {
    const S = state.summary; if (!S) return;
    const f = x => x ? x.toFixed(1) + ' cm' : '–';
    const lines = [`${t('best')}: ${$('bestSize').textContent} (${$('bestSub').textContent})`,
      `${t('height')}: ${f(S.H)}`, `${t('chest')}: ${f(S.C)}`, `${t('waist')}: ${f(S.W)}`];
    if (S.Hp) lines.push(`${t('hip')}: ${f(S.Hp)}`);
    if (S.torso) lines.push(`${t('length')}: ${f(S.torso + 2)}`);
    navigator.clipboard.writeText(lines.join('\n')).then(() => { $('copied').textContent = t('copied'); }, () => { $('copied').textContent = t('copyFail'); });
  };

  /* ---------- photo scan ---------- */
  const shots = { f: null, s: null };
  const pst = x => { $('pStatus').textContent = x; hook('status', x); };
  $('photoGo').onclick = () => { $('photoSec').classList.remove('hidden'); $('photoSec').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); };
  $('pfBtn').onclick = () => $('pfFile').click();
  $('psBtn').onclick = () => $('psFile').click();
  function takeShot(file, key, cvId) {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      shots[key] = c;
      const v = $(cvId); v.width = c.width; v.height = c.height; v.getContext('2d').drawImage(c, 0, 0); v.classList.add('on');
      hook('shot', key);
    };
    img.onerror = () => pst(String(file.name));
    img.src = url;
  }
  $('pfFile').addEventListener('change', e => { const f = e.target.files[0]; if (f) takeShot(f, 'f', 'pfCv'); e.target.value = ''; });
  $('psFile').addEventListener('change', e => { const f = e.target.files[0]; if (f) takeShot(f, 's', 'psCv'); e.target.value = ''; });

  let pose = null, poseCb = null;
  function loadPose() {
    if (pose) return Promise.resolve(pose);
    return new Promise((res, rej) => {
      const go = () => {
        try {
          const p = new window.Pose({ locateFile: f => 'lib/mp/' + f });
          p.setOptions({ modelComplexity: 1, enableSegmentation: true, smoothSegmentation: false, smoothLandmarks: false, minDetectionConfidence: 0.4 });
          p.onResults(r => { if (poseCb) poseCb(r); });
          p.initialize().then(() => { pose = p; res(p); }, rej);
        } catch (e) { rej(e); }
      };
      if (window.Pose) return go();
      const sc = document.createElement('script'); sc.src = 'lib/mp/pose.js'; sc.onload = go; sc.onerror = () => rej(new Error('pose.js'));
      document.head.appendChild(sc);
    });
  }
  function outline(canvas) {
    return new Promise((res, rej) => {
      poseCb = r => {
        poseCb = null;
        if (!r.segmentationMask || !r.poseLandmarks) return res(null);
        const w = canvas.width, h = canvas.height, c = document.createElement('canvas');
        c.width = w; c.height = h;
        const x = c.getContext('2d'); x.drawImage(r.segmentationMask, 0, 0, w, h);
        const px = x.getImageData(0, 0, w, h).data;
        let aMin = 255, aMax = 0;
        for (let i = 3; i < px.length; i += 400) { if (px[i] < aMin) aMin = px[i]; if (px[i] > aMax) aMax = px[i]; }
        const useA = aMax - aMin > 100, d = new Uint8Array(w * h), v = new Uint8Array(w * h);
        for (let i = 0; i < w * h; i++) { const q = useA ? px[i * 4 + 3] : px[i * 4]; v[i] = q; d[i] = q > 127 ? 1 : 0; }
        const lm = r.poseLandmarks.map(p => ({ x: p.x * w, y: p.y * h, v: p.visibility === undefined ? 1 : p.visibility }));
        res({ w, h, d, v, lm });
      };
      pose.reset();
      pose.send({ image: canvas }).catch(rej);
    });
  }
  function drawShot(cvId, src, mask, rows) {
    const v = $(cvId), x = v.getContext('2d');
    v.width = src.width; v.height = src.height; x.drawImage(src, 0, 0);
    const img = x.getImageData(0, 0, v.width, v.height), p = img.data;
    for (let i = 0; i < mask.d.length; i++) if (mask.d[i]) { p[i * 4] = p[i * 4] * 0.6 + 31 * 0.4; p[i * 4 + 1] = p[i * 4 + 1] * 0.6 + 67 * 0.4; p[i * 4 + 2] = p[i * 4 + 2] * 0.6 + 214 * 0.4; }
    x.putImageData(img, 0, 0);
    x.strokeStyle = '#ffd23f'; x.lineWidth = Math.max(4, v.width / 110);
    for (const y of rows) { x.beginPath(); x.moveTo(0, y); x.lineTo(v.width, y); x.stroke(); }
  }
  const runs = [];
  $('pClear').onclick = () => { runs.length = 0; shots.f = shots.s = null; $('pfCv').classList.remove('on'); $('psCv').classList.remove('on'); $('pClear').classList.add('hidden'); pst(''); };
  $('pGo').onclick = async () => {
    const H = parseFloat($('pH').value);
    if (!(H > 60 && H < 200)) { pst(t('pNeedH')); $('pH').focus(); return; }
    if (!shots.f || !shots.s) { pst(t('pNeed2')); return; }
    $('pGo').disabled = true;
    try {
      if (!pose) pst(t('pLoad'));
      await loadPose();
      pst(t('pWork'));
      const mf = await outline(shots.f);
      if (!mf) { pst(t('pNone').replace('{w}', t('pFront'))); return; }
      const ms = await outline(shots.s);
      if (!ms) { pst(t('pNone').replace('{w}', t('pSide'))); return; }
      let r;
      try { r = FitPhoto.analyze(mf, ms, H); } catch (e) { pst(t('pNone').replace('{w}', t('pFront'))); return; }
      if (r.chestD > r.chestW * 0.95 && !r.flags.includes('side')) r.flags.push('side');
      drawShot('pfCv', shots.f, r.front.m, [r.rowF(r.chestF), r.rowF(r.waistF), r.rowF(r.hipF)]);
      drawShot('psCv', shots.s, r.side.m, [r.rowS(r.chestF), r.rowS(r.waistF), r.rowS(r.hipF)]);
      runs.push(r);
      const med = k => { const a = runs.map(x => x[k]).filter(v => v > 0).sort((p, q) => p - q); return a.length ? a[Math.floor((a.length - 1) / 2)] : 0; };
      const fl = runs.length > 1 ? [...new Set(runs.flatMap(x => x.flags))].filter(f => runs.filter(x => x.flags.includes(f)).length * 2 > runs.length) : r.flags;
      state.photoTorso = med('torso');
      const hp = FitTurn.hairPx(r.front, mf.lm);
      const hairCm = hp !== null && hp > 0 ? Math.min(6, hp / r.front.px * H / (1 - hp / r.front.px)) : 0;
      const img = document.createElement('canvas'); img.width = shots.f.width; img.height = shots.f.height; img.getContext('2d').drawImage(shots.f, 0, 0);
      state.meas = { kind: 'photo', H, r, img, flags: fl, base: { C: med('C'), W: med('W'), Hp: med('Hp'), torso: med('torso') }, hair: hp !== null ? Math.round(hairCm * 2) / 2 : 0, hairAuto: hp !== null, pm: { C: 3, W: 3, Hp: 3 } };
      applyMeas();
      let msg = t('pDone');
      if (runs.length > 1) {
        const cs = runs.map(x => x.C), a = Math.min(...cs), b = Math.max(...cs);
        msg += ' ' + t('pRuns').replace('{n}', runs.length).replace('{a}', a.toFixed(1)).replace('{b}', b.toFixed(1));
        if (b - a > 2) msg += ' ' + t('pSpread').replace('{d}', (b - a).toFixed(1));
      }
      $('pClear').classList.remove('hidden');
      shots.f = shots.s = null;
      pst(msg);
      $('result').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    } catch (e) {
      console.error(e);
      pst(t('pFail').replace('{e}', e && e.message ? e.message : String(e)));
    } finally { $('pGo').disabled = false; }
  };

  /* measurements with the hair allowance applied: the outline is taller than his real height by the hair */
  function applyMeas() {
    const M = state.meas; if (!M) return;
    let v;
    if (M.kind === 'video') v = M.r.at(M.hair);
    else { const k = (M.H + M.hair) / M.H; v = { C: M.base.C * k, W: M.base.W * k, Hp: M.base.Hp * k, torso: M.base.torso * k }; }
    const torso = state.photoTorso && M.kind === 'video' ? state.photoTorso : v.torso;
    state.manual = { H: M.H, C: v.C, W: v.W, Hp: v.Hp, torso, flags: M.flags, video: M.kind === 'video', photo: M.kind === 'photo', pm: M.pm };
    state.lm = null; state.sample = false;
    showResults();
  }
  function setHair(cm) { if (state.meas) { state.meas.hair = Math.max(0, Math.min(8, cm)); applyMeas(); } }

  /* ---------- turn-around video ---------- */
  const vst = x => { $('vStatus').textContent = x; hook('status', x); };
  $('videoGo').onclick = () => { $('videoSec').classList.remove('hidden'); $('videoSec').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); };
  $('vBtn').onclick = () => {
    const H = parseFloat($('vHt').value);
    if (!(H > 60 && H < 200)) { vst(t('pNeedH')); $('vHt').focus(); return; }
    $('vFile').click();
  };
  $('vFile').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) videoScan(f); });
  const once = (el, ev, ms) => new Promise((res, rej) => {
    const tm = setTimeout(() => { el.removeEventListener(ev, h); rej(new Error('timeout')); }, ms || 8000);
    const h = () => { clearTimeout(tm); el.removeEventListener(ev, h); res(); };
    el.addEventListener(ev, h);
  });
  async function videoScan(file) {
    const H = parseFloat($('vHt').value);
    $('vBtn').disabled = true;
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto';
    const url = URL.createObjectURL(file);
    try {
      vst(t('vRead'));
      v.src = url;
      await once(v, 'loadeddata', 15000);
      if (!isFinite(v.duration)) { v.currentTime = 1e7; await once(v, 'seeked'); }
      try { await v.play(); v.pause(); } catch (e) {}
      const D = v.duration;
      if (!(D > 1) || !v.videoWidth) throw new Error('video');
      if (!pose) vst(t('pLoad'));
      await loadPose();
      const N = Math.max(36, Math.min(90, Math.round(D * 5)));
      const k = Math.min(1, 800 / Math.max(v.videoWidth, v.videoHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
      const cx = c.getContext('2d');
      const frames = [];
      for (let i = 0; i < N; i++) {
        vst(t('vProg').replace('{i}', i + 1).replace('{n}', N)); hook('progress', i / N);
        const tt = (i + 0.5) / N * D;
        v.currentTime = tt;
        try { await once(v, 'seeked', 5000); } catch (e) { continue; }
        cx.drawImage(v, 0, 0, c.width, c.height);
        const m = await outline(c);
        if (m) frames.push({ mask: m, t: tt });
      }
      let r;
      try { r = FitTurn.analyze(frames, H); }
      catch (e) { console.error('turn', e.message, JSON.stringify(e.debug || {}), frames.length); vst(e.message === 'turn' ? t('vTurn') : t('vFrames')); return; }
      /* preview: the frame facing the camera, with tape lines */
      const ft = r.front.t;
      v.currentTime = ft; try { await once(v, 'seeked', 5000); } catch (e) {}
      cx.drawImage(v, 0, 0, c.width, c.height);
      const P = r.front.P, row = f => Math.round(P.bot - f * P.px);
      drawShot('vCv', c, P.m, [row(r.chestF), row(r.waistF), row(r.hipF)]);
      $('vCv').classList.add('on');
      const fl = r.flags.slice();
      if (!state.photoTorso) fl.push('lenEst');
      const img = document.createElement('canvas'); img.width = c.width; img.height = c.height; img.getContext('2d').drawImage(c, 0, 0);
      const sp = k => r.spread[k] ? Math.max(0.6, r.spread[k] * H / Math.SQRT2 + 0.3) : 1.2;
      state.meas = { kind: 'video', H, r, img, flags: fl, hair: r.hairFaces >= 3 ? Math.round(r.hairAuto * 2) / 2 : 0, hairAuto: r.hairFaces >= 3, pm: { C: sp('C'), W: sp('W'), Hp: sp('Hp') } };
      applyMeas();
      vst(t('vDone').replace('{n}', r.frames).replace('{d}', r.turned));
      $('result').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    } catch (e) {
      console.error(e);
      vst(e && e.message === 'video' ? t('vBadVideo') : t('pFail').replace('{e}', e && e.message ? e.message : String(e)));
    } finally { URL.revokeObjectURL(url); $('vBtn').disabled = false; }
  }

  /* ---------- Measure app helper ---------- */
  $('measGo').onclick = () => { $('measSec').classList.remove('hidden'); $('measSec').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); };
  const trio = id => ['a', 'b', 'c'].map(x => parseFloat($(id + x).value)).filter(v => v > 0);
  const mid = a => { const b = a.slice().sort((p, q) => p - q); return b.length ? (b.length % 2 ? b[b.length >> 1] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2) : 0; };
  $('mGo2').onclick = () => {
    const get = {}, spread = [];
    for (const [id, key, name] of [['mH', 'H', 'm1'], ['mS', 'sh', 'm2'], ['mLn', 'len', 'm3'], ['mCw', 'cw', 'm4'], ['mCd', 'cd', 'm5'], ['mWw', 'ww', 'm6'], ['mWd', 'wd', 'm7']]) {
      const a = trio(id); get[key] = mid(a);
      if (a.length > 1) { const d = Math.max(...a) - Math.min(...a); if (d > 1) spread.push(t('mSpread').replace('{w}', t(name)).replace('{d}', d.toFixed(1))); }
    }
    if (!(get.H > 60) || !(get.cw > 10) || !(get.cd > 5)) { $('mStatus').textContent = t('mNeed'); return; }
    const C = FitPhoto.ellipse(get.cw / 2, get.cd / 2);
    const W = get.ww > 10 && get.wd > 5 ? FitPhoto.ellipse(get.ww / 2, get.wd / 2) : 0;
    state.manual = { H: get.H, C, W, torso: get.len > 15 ? get.len - 2 : 0, sh: get.sh > 10 ? get.sh : 0, flags: [], meas: true, spread };
    state.lm = null; state.sample = false;
    showResults();
    $('mStatus').textContent = t('mDone');
    $('result').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  };

  $('lang').onclick = () => { lang = lang === 'zh' ? 'en' : 'zh'; try { localStorage.setItem('fitscan-lang', lang); } catch (e) {} applyLang(); hook('lang', lang); };
  applyLang();
  window.FitApp = { state, CHART, sizeFor, t, lang: () => lang, hooks, shopCheck, takeShot, setHair, runPhotos: () => $('pGo').onclick(), videoScan, resetPhotos: () => $('pClear').onclick() };
}
