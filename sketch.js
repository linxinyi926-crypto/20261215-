(function () {
  window.addEventListener('error', function (e) {
    var banner = document.getElementById('error-banner');
    if (banner) {
      banner.style.display = 'block';
      banner.textContent = '錯誤：' + e.message + '（第 ' + e.lineno + ' 行）';
    }
  });

  if (!window.THREE) {
    var banner = document.getElementById('error-banner');
    if (banner) {
      banner.style.display = 'block';
      banner.textContent = 'Three.js 尚未載入，請檢查網路連線或 index.html 的 script 標籤。';
    }
    return;
  }

  var THREE = window.THREE;

  var GAME_STATE = {
    INTRO: 'INTRO',
    EXPLORING: 'EXPLORING',
    DIALOGUE: 'DIALOGUE',
    QUIZ: 'QUIZ',
    TRANSITION: 'TRANSITION',
    ENDING: 'ENDING'
  };

  var currentState = GAME_STATE.INTRO;
  var playerGender = 'male'; // 'male' | 'female'
  var score = 0;
  var lives = 4;
  var currentStageIndex = 0;
  var stageQuestionIndex = 0;
  var stageQuestions = [[], [], [], []];
  var answeredHistory = [];
  var hintTimer = null;

  // 地圖放大約 1.5 倍後的四個關卡座標（由南向北）
  var STAGES = [
    {
      id: 1,
      name: '第一站：台南・安平古堡（荷治與明鄭時期）',
      character: '鄭成功',
      roleTitle: '延平郡王（1661年）',
      pos: { x: -1.75, y: 0.85, z: 4.35 },
      camDist: 8.5,
      introText: '「看你衣著奇特，莫非是從未來不小心墜入此地的異客？我是鄭成功！想靠時空裂縫回到未來，先答對我關於大航海與明鄭的考驗！」',
      nextHint: '台南時空信標已啟動！請往北前往中部的【彰化・八卦山】尋找林爽文。',
      tragicEnding: '你在1661年熱蘭遮城圍城戰中因不熟水土與補給斷絕，不幸染上瘴癘倒在台江內海沙洲，時空裂縫消散，再也回不到未來……'
    },
    {
      id: 2,
      name: '第二站：彰化・八卦山（清領時期）',
      character: '林爽文',
      roleTitle: '天地會領袖（1786年）',
      pos: { x: -1.45, y: 0.85, z: 0.75 },
      camDist: 8.5,
      introText: '「吾乃林爽文！清領時期官逼民反，台灣流傳『三年一小反，五年一大亂』。你若懂這段開墾與民變歷史，我便助你北上尋路！」',
      nextHint: '中部時空能量已充能！請繼續向北前往北部的【台北・大稻埕】尋找蔣渭水！',
      tragicEnding: '你作為天地會傳令兵，在1788年大里杙之役遭大軍包圍，突圍失敗後被押解進京，永遠留在了清代民變的歷史中，無法回到未來……'
    },
    {
      id: 3,
      name: '第三站：台北・大稻埕（日治時期）',
      character: '蔣渭水',
      roleTitle: '台灣文化協會創辦人（1921年）',
      pos: { x: 1.1, y: 0.85, z: -3.15 },
      camDist: 8.5,
      introText: '「我是蔣渭水！『同胞須團結，團結真有力！』你說你是意外穿越來的？先通過日治時期的文化與歷史考驗，再往北走吧！」',
      nextHint: '大稻埕考驗完成！最後一站就在最北端的【淡水・滬尾】，回到未來的時空之門就在那裡！',
      tragicEnding: '1923年「治警事件」爆發，你因協助運送《台灣民報》原稿遭逮捕入獄，錯過了時空裂縫開啟的時刻，困在過去……'
    },
    {
      id: 4,
      name: '第四站：淡水・滬尾（清法戰爭與戰後民主）',
      character: '劉銘傳',
      roleTitle: '台灣首任巡撫（1885年）',
      pos: { x: 0.55, y: 0.85, z: -5.4 },
      camDist: 8.5,
      introText: '「本撫劉銘傳鎮守滬尾！台灣建省開啟鐵路與電報近代化。這也是你重返未來的最後一關，拿出你的歷史實力吧！」',
      nextHint: '所有歷史考驗皆已通過！淡水河畔的時空之門正式開啟！',
      tragicEnding: '1884年清法戰爭滬尾之役砲火連天，你在搶修砲台防線時不幸被砲火波及，長眠於淡水河畔，未能回到未來……'
    }
  ];

  var BUILTIN_QUESTIONS = [
    { stage: 1, question: '17世紀荷蘭東印度公司在台南建立的統治中心稱為什麼？', options: ['紅毛城', '熱蘭遮城', '億載金城', '普羅民遮城'], answer: 1, hint: '鄭成功說：「想一想，我1661年圍攻的那座安平古堡前身，荷蘭人叫它什麼名字呢？」', explanation: '1624年荷蘭人在大員興建熱蘭遮城作為統治中心，普羅民遮城（赤崁樓）則為商業市街行政中心。' },
    { stage: 1, question: '荷蘭統治期間，利用羅馬拼音拼寫原住民語言所創的契約文字稱為？', options: ['新港文書', '西拉雅文', '大員拼音', '荷蘭契字'], answer: 0, hint: '鄭成功說：「這份雙語契約跟台南新港社有關，早期原住民與漢人簽土地契約都會用到喔！」', explanation: '荷蘭傳教士以羅馬字母拼寫西拉雅語，後來成為原住民與漢人簽訂土地契約的「新港文書」。' },
    { stage: 1, question: '1661年鄭成功攻台時，趁漲潮進入台江內海的水道是哪裡？', options: ['淡水河口', '鹿耳門', '安平港', '打狗港'], answer: 1, hint: '鄭成功說：「就在台南北側的沙洲水道，我趁著漲潮讓大船順利駛入台江內海！」', explanation: '鄭成功利用漲潮通過水淺沙多的鹿耳門水道，出奇制意切斷荷軍聯繫。' },
    { stage: 1, question: '明鄭時期協助鄭經推動屯田與興建全台第一座孔廟的參軍是誰？', options: ['陳永華', '施琅', '沈光文', '顏思齊'], answer: 0, hint: '鄭成功說：「他可是輔佐鄭氏的重要謀士，主張『十年成長，十年教養』，還蓋了孔廟推廣儒學！」', explanation: '陳永華主張「十年成長，十年教養」，興建台南孔廟推廣儒學。' },
    { stage: 1, question: '明鄭時期為解決軍糧不足，讓軍隊平時耕種、戰時作戰的制度是？', options: ['三七五減租', '軍屯制度', '公地放領', '地租改革'], answer: 1, hint: '鄭成功說：「看看今天台灣好多地名都有個『營』字，像是左營、新營，都是當時留下的痕跡！」', explanation: '明鄭推行軍屯制度（如左營、新營、林鳳營），實現寓兵於農。' },
    { stage: 1, question: '1626年西班牙人曾佔領台灣北部，1642年最終被哪個勢力驅逐？', options: ['鄭成功', '荷蘭東印度公司', '清朝水師', '日本倭寇'], answer: 1, hint: '鄭成功說：「在我來台之前，台灣北部曾有西班牙人駐守，後來是被當時佔領南部的荷蘭人打退的。」', explanation: '1642年荷蘭軍隊北上攻下雞籠，迫使西班牙人撤離台灣。' },
    { stage: 1, question: '1683年率領清朝水師攻打澎湖，促使鄭克塽投降並將台灣納入清朝版圖的將領是？', options: ['劉銘傳', '施琅', '沈葆楨', '丁日昌'], answer: 1, hint: '鄭成功說：「他原本是我麾下的將領，後來降清領兵在澎湖海戰獲勝，還上書主張留下台灣。」', explanation: '施琅在澎湖海戰獲勝後，上書力主將台灣納入清朝版圖。' },
    { stage: 1, question: '荷蘭時期引進黃牛並招募漢人開墾，最主要的兩項出口作物為何？', options: ['稻米與茶葉', '蔗糖與鹿皮', '樟腦與煤礦', '香蕉與鳳梨'], answer: 1, hint: '鄭成功說：「荷蘭人把白糖運往波斯與歐洲，又把獵捕到的鹿皮賣到日本去賺錢！」', explanation: '荷治時期透過漢人種植甘蔗製糖並收購鹿皮，使台灣成為東亞轉口貿易基地。' },

    { stage: 2, question: '清領初期「渡台禁令」規定渡台者不得攜帶什麼？', options: ['白銀', '家眷', '農具', '書籍'], answer: 1, hint: '林爽文說：「因為不能帶妻小來台，早期台灣多了很多單身漢，地方上常叫他們『羅漢腳』。」', explanation: '清廷限制攜帶眷屬渡台，造成男女比例失衡與社會動盪。' },
    { stage: 2, question: '清代台灣三大民變中，規模最大且由天地會領袖發起的是哪一事件？', options: ['朱一貴事件', '林爽文事件', '戴潮春事件', '郭懷一事件'], answer: 1, hint: '林爽文說：「就是1786年我在彰化起事的那一場啦！清廷派了福康安帶大軍才平定下來。」', explanation: '林爽文事件波及全台，清廷派福康安率大軍平定。' },
    { stage: 2, question: '清領前期「一府二鹿三艋舺」中的「二鹿」是指今日何處？', options: ['彰化鹿港', '嘉義鹿草', '台南鹿耳門', '南投鹿谷'], answer: 0, hint: '林爽文說：「我活動的彰化一帶就有這座繁榮港口，『一府』是台南，『三艋舺』是台北萬華。」', explanation: '「一府」台南、「二鹿」彰化鹿港、「三艋舺」台北萬華，反映港市北移。' },
    { stage: 2, question: '引濁水溪灌溉彰化平原、由施世榜出資興建的著名水圳是？', options: ['瑠公圳', '八堡圳', '曹公圳', '嘉南大圳'], answer: 1, hint: '林爽文說：「這條水圳引濁水溪水灌溉彰化八堡農田，讓中部變成重要穀倉！」', explanation: '八堡圳讓中部成為重要糧倉，至今仍灌溉大片農田。' },
    { stage: 2, question: '清領時期為防止漢人侵墾原住民土地，在山區立碑挖溝堆土的界線稱為？', options: ['隘勇線', '土牛紅線', '海禁線', '保甲線'], answer: 1, hint: '林爽文說：「堆起來的土堤形狀像牛背，用來劃分漢人與原住民的活動範圍。」', explanation: '土牛紅線用以區隔漢人與原住民活動範圍，減少土地衝突。' },
    { stage: 2, question: '清代由同業或同地區商人組成、類似今日商會的組織稱為什麼？', options: ['郊', '行', '社', '會館'], answer: 0, hint: '林爽文說：「像台南三郊、鹿港泉郊都是這類組織，會協調貿易也會做地方公益。」', explanation: '「郊」是清代台灣特有的商業同業公會，協調貿易與地方公益。' },
    { stage: 2, question: '1874年日本藉口琉球漂流民遭殺害出兵恆春半島，稱為？', options: ['牡丹社事件', '西來庵事件', '霧社事件', '樟腦戰爭'], answer: 0, hint: '林爽文說：「這件事讓清廷驚覺台灣海防很重要，後來派沈葆楨來台加強防務。」', explanation: '牡丹社事件後清廷派沈葆楨來台修築砲台並推動開山撫番。' },
    { stage: 2, question: '沈葆楨推動「開山撫番」時，廢除了哪一項政策以鼓勵開墾？', options: ['渡台禁令', '三七五減租', '專賣制度', '保甲制度'], answer: 0, hint: '林爽文說：「把原本限制來台與入山的規矩廢除後，更多人得以進入山區與東部開墾。」', explanation: '廢除渡台禁令後加速台灣各區域的開發與人口流動。' },

    { stage: 3, question: '1895年清朝因甲午戰爭戰敗，將台灣與澎湖割讓給日本的條約是？', options: ['南京條約', '馬關條約', '辛丑條約', '北京條約'], answer: 1, hint: '蔣渭水說：「1895年在日本下關簽訂的條約，台灣紳民隨後還成立『台灣民主國』抵抗。」', explanation: '1895年簽訂《馬關條約》，台灣紳民隨後成立「台灣民主國」抗日。' },
    { stage: 3, question: '日治初期總督府結合警察制度，以十戶為甲、十甲為保的控管制度是？', options: ['保甲制度', '理蕃政策', '皇民化運動', '地方自治'], answer: 0, hint: '蔣渭水說：「這個制度利用傳統鄰里組織搭配警察，負責戶口、衛生與治安連坐控管。」', explanation: '保甲制度協助警察控制基層社會、推行衛生與徵稅。' },
    { stage: 3, question: '日治前期台灣總督府經濟定位的口號為何？', options: ['工業台灣、農業南洋', '農業台灣、工業日本', '南進基地化', '三七五減租'], answer: 1, hint: '蔣渭水說：「早期台灣主要供應日本本土所需的稻米與蔗糖，後來戰爭時期才轉向軍需工業。」', explanation: '日治前期以「農業台灣、工業日本」為方針，1930年代起轉向軍需工業。' },
    { stage: 3, question: '1921年蔣渭水與林獻堂等人成立，透過報刊與演講啟迪民智的組織是？', options: ['台灣文化協會', '台灣民眾黨', '台灣共產黨', '新民會'], answer: 0, hint: '蔣渭水說：「這就是我參與創辦的協會！我們靠《台灣民報》和文化演講團替大家開啟新觀念。」', explanation: '台灣文化協會透過《台灣民報》與文化演講推動非武裝啟蒙運動。' },
    { stage: 3, question: '日治時期主持興建烏山頭水庫與嘉南大圳的技師是誰？', options: ['後藤新平', '八田與一', '兒玉源太郎', '伊澤修二'], answer: 1, hint: '蔣渭水說：「他採用『三年輪作制』調配灌溉用水，讓嘉南平原的農產大幅增加。」', explanation: '八田與一設計的嘉南大圳於1930年完工，大幅提升農業產量。' },
    { stage: 3, question: '1930年南投霧社賽德克族人不滿壓迫，由哪一位頭目領導抗日？', options: ['莫那・魯道', '余清芳', '羅福星', '林少貓'], answer: 0, hint: '蔣渭水說：「這場抗日行動震驚日本政府，後來電影《賽德克・巴萊》也講過這段歷史。」', explanation: '霧社事件促使日本總督府檢討高壓理蕃政策。' },
    { stage: 3, question: '1937年中日戰爭爆發後，日本推行「皇民化運動」，下列何者屬之？', options: ['鼓勵說台語', '改日本姓氏與參拜神社', '舉辦議會請願', '開放自由辦報'], answer: 1, hint: '蔣渭水說：「當時要求台灣人講日語、改日本姓名、參拜神社，想把大家變成效忠天皇的皇國民。」', explanation: '皇民化運動包含推行日語家庭、改日本姓名與參拜神社等措施。' },

    { stage: 4, question: '1884年清法戰爭期間，督辦台灣軍務並守住淡水的將領是誰？', options: ['劉銘傳', '沈葆楨', '唐景崧', '劉永福'], answer: 0, hint: '劉銘傳說：「別看我站在淡水，其實1884年清法戰爭時，我就是在滬尾守住防線的人！」', explanation: '劉銘傳在滬尾之役擊退法軍，1885年台灣正式建省。' },
    { stage: 4, question: '劉銘傳擔任台灣巡撫期間的建設中，下列哪一項「不是」他的政績？', options: ['興建基隆至新竹鐵路', '架設台閩海底電報', '設立西學堂與電報學堂', '縱貫鐵路全線通車'], answer: 3, hint: '劉銘傳說：「我只蓋到基隆到新竹這一段喔！貫通南北的縱貫鐵路是1908年日治時期才全線通車。」', explanation: '劉銘傳僅完成基隆至新竹鐵路，全島縱貫鐵路於1908年日治時期才完工。' },
    { stage: 4, question: '1947年因查緝私菸引發衝突，進而演變為全台抗爭的事件是？', options: ['二二八事件', '美麗島事件', '中壢事件', '野百合學運'], answer: 0, hint: '劉銘傳說：「導火線是台北查緝私菸引發衝突，是戰後台灣歷史上非常沈痛的一頁。」', explanation: '二二八事件是戰後台灣歷史上極為沈痛的衝突與傷痕。' },
    { stage: 4, question: '1950年代政府為改善農民生活推行的土地改革包含？', options: ['公地放領與三七五減租', '十大建設', '南進政策', '皇民化運動'], answer: 0, hint: '劉銘傳說：「透過減輕佃農地租負擔與讓農民取得耕地，提升耕作意願並奠定經濟基礎。」', explanation: '土地改革提升農民生產意願，並為後續工業化奠定基礎。' },
    { stage: 4, question: '1970年代帶動台灣經濟起飛的十大建設包含下列哪一項？', options: ['中山高速公路', '高鐵延伸屏東', '雪山隧道', '桃園機場捷運'], answer: 0, hint: '劉銘傳說：「這項大型交通建設連結南北西部走廊，幫助台灣度過能源危機並帶動經濟成長。」', explanation: '十大建設強化交通與重工業基礎，協助台灣度過能源危機。' },
    { stage: 4, question: '1987年7月解除實施長達38年的哪一項法令，開啟民主新頁？', options: ['戒嚴令', '渡台禁令', '保甲制度', '耕者有其田條例'], answer: 0, hint: '劉銘傳說：「解除這項法令後，集會結社與新聞出版的限制逐步放寬，台灣走向民主化。」', explanation: '1987年解嚴後集會結社與言論自由大幅擴展，台灣邁向民主化。' },
    { stage: 4, question: '1996年台灣舉行歷史上第一次人民直接選舉產生的公職是？', options: ['總統與副總統', '省長', '直轄市長', '立法委員'], answer: 0, hint: '劉銘傳說：「這是台灣民主發展的重要里程碑，由全體公民直接投票選出國家正副元首。」', explanation: '1996年首次總統直選完成，實現最高領導人由公民直接投票產生。' }
  ];

  var audioCtx = null;
  function playSound(type) {
    try {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtx) audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      var now = audioCtx.currentTime;

      if (type === 'correct') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.1);
        osc.frequency.setValueAtTime(783.99, now + 0.2);
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.45);
        osc.start(now);
        osc.stop(now + 0.45);
      } else if (type === 'wrong') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.linearRampToValueAtTime(105, now + 0.35);
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
        osc.start(now);
        osc.stop(now + 0.4);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
      }
    } catch (_) {}
  }

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f172a);
  scene.fog = new THREE.FogExp2(0x0f172a, 0.018);

  var camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 140);
  var camRadius = 9.0;
  var camPitch = 0.72; // 俯仰角（弧度）
  var yawAngle = 0;   // 水平方位角

  var renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  document.body.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 0.78));
  var dirLight = new THREE.DirectionalLight(0xfffbeb, 1.25);
  dirLight.position.set(12, 22, 14);
  dirLight.castShadow = true;
  scene.add(dirLight);

  var ocean = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 120),
    new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.35, metalness: 0.35 })
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.receiveShadow = true;
  scene.add(ocean);

  // ==========================================
  // 放大版 3D 台灣島嶼（約 1.5 倍尺度）
  // ==========================================
  var islandMesh = null;
  var MAP_SCALE = 1.5;

  function createTaiwanIsland() {
    var shape = new THREE.Shape();
    shape.moveTo(0.5 * MAP_SCALE, 4.6 * MAP_SCALE);
    shape.bezierCurveTo(1.55 * MAP_SCALE, 4.0 * MAP_SCALE, 1.95 * MAP_SCALE, 2.7 * MAP_SCALE, 1.65 * MAP_SCALE, 1.1 * MAP_SCALE);
    shape.bezierCurveTo(1.35 * MAP_SCALE, -0.5 * MAP_SCALE, 0.95 * MAP_SCALE, -2.5 * MAP_SCALE, 0.3 * MAP_SCALE, -4.4 * MAP_SCALE);
    shape.bezierCurveTo(-0.3 * MAP_SCALE, -4.6 * MAP_SCALE, -0.75 * MAP_SCALE, -3.5 * MAP_SCALE, -1.35 * MAP_SCALE, -2.6 * MAP_SCALE);
    shape.bezierCurveTo(-1.9 * MAP_SCALE, -1.4 * MAP_SCALE, -1.9 * MAP_SCALE, 0.2 * MAP_SCALE, -1.45 * MAP_SCALE, 1.7 * MAP_SCALE);
    shape.bezierCurveTo(-1.05 * MAP_SCALE, 2.9 * MAP_SCALE, -0.3 * MAP_SCALE, 3.9 * MAP_SCALE, 0.5 * MAP_SCALE, 4.6 * MAP_SCALE);

    var geometry = new THREE.ExtrudeGeometry(shape, {
      steps: 2,
      depth: 0.65,
      bevelEnabled: true,
      bevelThickness: 0.2,
      bevelSize: 0.24,
      bevelSegments: 3
    });
    geometry.rotateX(-Math.PI / 2);

    islandMesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.72 })
    );
    islandMesh.position.y = 0.1;
    islandMesh.castShadow = true;
    islandMesh.receiveShadow = true;
    scene.add(islandMesh);

    var peakMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.9 });
    [
      { x: 0.35 * MAP_SCALE, z: -1.7 * MAP_SCALE, r: 0.75 * MAP_SCALE, h: 1.5 * MAP_SCALE },
      { x: 0.25 * MAP_SCALE, z: -0.3 * MAP_SCALE, r: 0.95 * MAP_SCALE, h: 1.9 * MAP_SCALE },
      { x: 0.1 * MAP_SCALE, z: 1.1 * MAP_SCALE, r: 0.85 * MAP_SCALE, h: 1.6 * MAP_SCALE },
      { x: 0.0 * MAP_SCALE, z: 2.3 * MAP_SCALE, r: 0.65 * MAP_SCALE, h: 1.2 * MAP_SCALE }
    ].forEach(function (p) {
      var cone = new THREE.Mesh(new THREE.ConeGeometry(p.r, p.h, 7), peakMat);
      cone.position.set(p.x, 0.75 + p.h / 2, p.z);
      cone.castShadow = true;
      scene.add(cone);
    });
  }
  createTaiwanIsland();

  // ==========================================
  // 玩家角色（支援選擇男 / 女外觀 + WASD 行走）
  // ==========================================
  var playerGroup = new THREE.Group();
  var playerCoatMat = new THREE.MeshStandardMaterial({ color: 0x2563eb });
  var playerHairMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });
  var playerAccentMat = new THREE.MeshStandardMaterial({ color: 0xfacc15 });

  var pCoat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.7, 12), playerCoatMat);
  pCoat.position.y = 0.38;
  playerGroup.add(pCoat);

  var pHead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 16), new THREE.MeshStandardMaterial({ color: 0xfde68a }));
  pHead.position.y = 0.96;
  playerGroup.add(pHead);

  var pHair = new THREE.Mesh(new THREE.SphereGeometry(0.255, 16, 16), playerHairMat);
  pHair.position.set(0, 1.0, -0.02);
  playerGroup.add(pHair);

  var pAccessory = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.28), playerAccentMat);
  pAccessory.position.set(0, 1.2, 0.02);
  playerGroup.add(pAccessory);

  playerGroup.position.set(-1.5, 0.85, 5.4);
  scene.add(playerGroup);

  function applyPlayerGenderAppearance() {
    if (playerGender === 'female') {
      playerCoatMat.color.setHex(0xe11d48);
      pCoat.scale.set(0.92, 1.0, 1.08);
      pHair.scale.set(1.14, 1.06, 1.16);
      pHair.position.set(0, 0.96, -0.04);
      pAccessory.geometry = new THREE.TorusGeometry(0.15, 0.035, 8, 16);
      pAccessory.rotation.x = Math.PI / 2;
      pAccessory.position.set(0, 1.18, 0.02);
    } else {
      playerCoatMat.color.setHex(0x2563eb);
      pCoat.scale.set(1.05, 1.0, 1.0);
      pHair.scale.set(1.0, 1.0, 1.0);
      pHair.position.set(0, 1.0, -0.02);
      pAccessory.geometry = new THREE.BoxGeometry(0.34, 0.08, 0.28);
      pAccessory.rotation.x = 0;
      pAccessory.position.set(0, 1.2, 0.02);
    }
  }
  applyPlayerGenderAppearance();

  var targetPlayerPos = playerGroup.position.clone();
  var npcMeshes = [];
  var stageRings = [];

  function createNameSprite(text) {
    var canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fillRect(8, 8, 240, 48);
    ctx.font = 'bold 28px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 34);

    var tex = new THREE.CanvasTexture(canvas);
    var sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex }));
    sprite.position.y = 2.05;
    sprite.scale.set(2.2, 0.55, 1);
    return sprite;
  }

  function buildHistoricalCharacter(stageId) {
    var g = new THREE.Group();
    var skinMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.7 });
    var hairMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });

    var torso = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.36, 0.82, 14), new THREE.MeshStandardMaterial({ color: 0x7c2d12 }));
    torso.position.y = 0.44;
    g.add(torso);

    var head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 18, 18), skinMat);
    head.position.y = 1.08;
    g.add(head);

    if (stageId === 1) {
      torso.material.color.setHex(0x7c2d12);
      var cape = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.78, 12), new THREE.MeshStandardMaterial({ color: 0x991b1b }));
      cape.position.set(0, 0.46, -0.08);
      g.add(cape);

      var helmet = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.28, 0.24, 14), new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.4, roughness: 0.4 }));
      helmet.position.set(0, 1.33, 0);
      g.add(helmet);

      var beard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.08), hairMat);
      beard.position.set(0, 0.92, 0.21);
      g.add(beard);
    } else if (stageId === 2) {
      torso.material.color.setHex(0x047857);
      var belt = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.33, 0.11, 14), new THREE.MeshStandardMaterial({ color: 0xf59e0b }));
      belt.position.y = 0.48;
      g.add(belt);

      var cap = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), hairMat);
      cap.position.set(0, 1.1, 0);
      g.add(cap);
    } else if (stageId === 3) {
      torso.material.color.setHex(0x1e3a8a);
      var tie = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.05), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
      tie.position.set(0, 0.6, 0.25);
      g.add(tie);

      var hair = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
      hair.position.set(0, 1.12, -0.02);
      g.add(hair);

      var glassesMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, metalness: 0.6, roughness: 0.2 });
      var leftLens = new THREE.Mesh(new THREE.RingGeometry(0.048, 0.068, 12), glassesMat);
      leftLens.position.set(-0.085, 1.1, 0.255);
      var rightLens = new THREE.Mesh(new THREE.RingGeometry(0.048, 0.068, 12), glassesMat);
      rightLens.position.set(0.085, 1.1, 0.255);
      g.add(leftLens, rightLens);
    } else {
      torso.material.color.setHex(0x581c87);
      var badge = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.23, 0.04), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
      badge.position.set(0, 0.58, 0.27);
      g.add(badge);

      var officialHat = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.17, 16), new THREE.MeshStandardMaterial({ color: 0x1f2937 }));
      officialHat.position.set(0, 1.32, 0);
      var topBead = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
      topBead.position.set(0, 1.43, 0);
      g.add(officialHat, topBead);
    }

    return g;
  }

  STAGES.forEach(function (stage, idx) {
    var npcGroup = buildHistoricalCharacter(stage.id);
    npcGroup.add(createNameSprite(stage.character));
    npcGroup.position.set(stage.pos.x, stage.pos.y, stage.pos.z);
    scene.add(npcGroup);
    npcMeshes.push(npcGroup);

    var ring = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 0.85, 24),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(stage.pos.x, 0.86, stage.pos.z);
    ring.visible = idx === 0;
    scene.add(ring);
    stageRings.push(ring);
  });

  function setQuestionsByStage(list) {
    stageQuestions = [[], [], [], []];
    list.forEach(function (q) {
      if (q.stage >= 1 && q.stage <= 4) {
        stageQuestions[q.stage - 1].push(q);
      }
    });
    for (var s = 0; s < 4; s++) {
      if (stageQuestions[s].length < 4) {
        var backups = BUILTIN_QUESTIONS.filter(function (bq) { return bq.stage === s + 1; });
        for (var i = 0; i < backups.length; i++) {
          if (stageQuestions[s].length >= 4) break;
          stageQuestions[s].push(backups[i]);
        }
      }
    }
  }

  function parseCSVLine(line) {
    var result = [];
    var current = '';
    var inQuotes = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  }

  function initQuestions() {
    setQuestionsByStage(BUILTIN_QUESTIONS);
    if (window.location.protocol === 'file:') return;

    fetch('./data/questions.csv')
      .then(function (res) { return res.ok ? res.text() : ''; })
      .then(function (raw) {
        if (!raw) return;
        var lines = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim().split('\n');
        var parsed = [];
        for (var i = 1; i < lines.length; i++) {
          if (!lines[i].trim()) continue;
          var cols = parseCSVLine(lines[i]);
          if (cols.length >= 6) {
            var num = parseInt(cols[0], 10);
            var stg = num <= 8 ? 1 : num <= 16 ? 2 : num <= 23 ? 3 : 4;
            var opts = cols[2].split('/').map(function (o) {
              return o.replace(/^[A-D]\.\s*/, '').trim();
            });
            var ansMap = { A: 0, B: 1, C: 2, D: 3 };
            parsed.push({
              stage: stg,
              question: cols[1],
              options: opts.length === 4 ? opts : ['A', 'B', 'C', 'D'],
              answer: ansMap[cols[3].toUpperCase()] || 0,
              hint: cols[5],
              explanation: cols[5] + '（難度：' + cols[4] + '）'
            });
          }
        }
        if (parsed.length >= 16) setQuestionsByStage(parsed);
      })
      .catch(function () {});
  }

  // ==========================================
  // WASD 鍵盤行走 + 滑鼠/觸控轉換方位與點擊移動
  // ==========================================
  var keysPressed = { w: false, a: false, s: false, d: false };

  window.addEventListener('keydown', function (e) {
    var k = e.key.toLowerCase();
    if (k === 'w' || k === 'a' || k === 's' || k === 'd') {
      keysPressed[k] = true;
    } else if (k === 'e' && currentState === GAME_STATE.EXPLORING) {
      var currentNpc = npcMeshes[currentStageIndex];
      if (currentNpc && playerGroup.position.distanceTo(currentNpc.position) <= 3.6) {
        playSound('click');
        startStageDialogue(currentStageIndex);
      }
    }
  });

  window.addEventListener('keyup', function (e) {
    var k = e.key.toLowerCase();
    if (k === 'w' || k === 'a' || k === 's' || k === 'd') {
      keysPressed[k] = false;
    }
  });

  var raycaster = new THREE.Raycaster();
  var pointer = new THREE.Vector2();
  var isDragging = false;
  var lastPointer = { x: 0, y: 0 };
  var downPointer = { x: 0, y: 0 };

  window.addEventListener('pointerdown', function (e) {
    isDragging = true;
    lastPointer = { x: e.clientX, y: e.clientY };
    downPointer = { x: e.clientX, y: e.clientY };
  });

  window.addEventListener('pointermove', function (e) {
    if (!isDragging || currentState === GAME_STATE.QUIZ || currentState === GAME_STATE.ENDING) return;
    var dx = e.clientX - lastPointer.x;
    var dy = e.clientY - lastPointer.y;
    lastPointer = { x: e.clientX, y: e.clientY };

    // 滑鼠/觸控拖曳轉換方位與俯仰角
    yawAngle -= dx * 0.008;
    camPitch = Math.max(0.28, Math.min(1.25, camPitch + dy * 0.006));
  });

  window.addEventListener('pointerup', function (e) {
    var dragDist = Math.hypot(e.clientX - downPointer.x, e.clientY - downPointer.y);
    isDragging = false;
    if (dragDist > 10 || currentState !== GAME_STATE.EXPLORING) return;
    if (e.target.tagName !== 'CANVAS') return;

    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    var currentNpc = npcMeshes[currentStageIndex];
    var npcHits = raycaster.intersectObjects(currentNpc.children, true);

    if (npcHits.length > 0) {
      var dist = playerGroup.position.distanceTo(currentNpc.position);
      if (dist <= 3.6) {
        playSound('click');
        startStageDialogue(currentStageIndex);
      } else {
        targetPlayerPos.set(currentNpc.position.x - 0.6, 0.85, currentNpc.position.z + 0.6);
        showToast('正在前往歷史人物身邊，靠近後再次點擊角色或按 E 即可對話！');
      }
      return;
    }

    if (islandMesh) {
      var hits = raycaster.intersectObject(islandMesh, true);
      if (hits.length > 0) {
        targetPlayerPos.set(hits[0].point.x, 0.85, hits[0].point.z);
      }
    }
  });

  window.addEventListener('wheel', function (e) {
    camRadius = Math.max(4.5, Math.min(22, camRadius + e.deltaY * 0.006));
  }, { passive: true });

  function $(id) {
    return document.getElementById(id);
  }

  function updateHUD() {
    if ($('gender-display')) {
      $('gender-display').textContent = playerGender === 'female' ? '旅人：👧 女生' : '旅人：👦 男生';
    }
    if ($('score-display')) $('score-display').textContent = '分數：' + score;
    if ($('lives-display')) {
      $('lives-display').textContent = '剩餘機會：' + '❤️'.repeat(Math.max(0, lives)) + '🖤'.repeat(Math.max(0, 4 - lives));
    }
    if ($('stage-display')) $('stage-display').textContent = (STAGES[currentStageIndex] && STAGES[currentStageIndex].name) || '時空旅程完成';
  }

  function showToast(msg) {
    var toast = $('toast-msg');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(function () { toast.classList.remove('show'); }, 2800);
  }

  function startStageDialogue(stageIdx) {
    currentState = GAME_STATE.DIALOGUE;
    var stage = STAGES[stageIdx];
    $('dialogue-panel').classList.remove('hidden');
    $('char-title').textContent = stage.character + '（' + stage.roleTitle + '）';
    $('dialogue-text').textContent = stage.introText;
    $('hint-box').classList.add('hidden');

    var box = $('options-container');
    box.innerHTML = '';

    var btn = document.createElement('button');
    btn.className = 'action-btn primary';
    btn.textContent = '接受歷史考驗・爭取回到未來！';
    btn.onclick = function () {
      playSound('click');
      stageQuestionIndex = 0;
      presentQuestion();
    };
    box.appendChild(btn);
  }

  function presentQuestion() {
    currentState = GAME_STATE.QUIZ;
    clearTimeout(hintTimer);

    var qList = stageQuestions[currentStageIndex];
    var qData = qList[stageQuestionIndex];
    var stage = STAGES[currentStageIndex];

    $('char-title').textContent = stage.character + ' 的考驗（第 ' + (stageQuestionIndex + 1) + ' / ' + qList.length + ' 題）';
    $('dialogue-text').textContent = qData.question;

    var hintBox = $('hint-box');
    hintBox.classList.add('hidden');
    hintBox.textContent = '💬 ' + qData.hint;

    hintTimer = setTimeout(function () {
      hintBox.classList.remove('hidden');
    }, 10000);

    var box = $('options-container');
    box.innerHTML = '';

    qData.options.forEach(function (opt, idx) {
      var btn = document.createElement('button');
      btn.className = 'option-btn';
      btn.textContent = ['A', 'B', 'C', 'D'][idx] + '. ' + opt;
      btn.onclick = function () { handleAnswer(idx, btn); };
      box.appendChild(btn);
    });
  }

  function handleAnswer(selectedIdx, btnEl) {
    clearTimeout(hintTimer);
    var qList = stageQuestions[currentStageIndex];
    var qData = qList[stageQuestionIndex];
    var isCorrect = selectedIdx === qData.answer;

    answeredHistory.push({
      stageName: STAGES[currentStageIndex].name,
      question: qData.question,
      userAnswer: qData.options[selectedIdx],
      correctAnswer: qData.options[qData.answer],
      isCorrect: isCorrect,
      explanation: qData.explanation
    });

    document.querySelectorAll('.option-btn').forEach(function (b) { b.disabled = true; });
    var flash = $('screen-flash');

    if (isCorrect) {
      playSound('correct');
      score += 100;
      btnEl.classList.add('correct');
      if (flash) flash.className = 'flash-green';
      showToast('答對了！時空能量 +100 分');
    } else {
      playSound('wrong');
      lives -= 1;
      btnEl.classList.add('wrong');
      var rightBtn = document.querySelectorAll('.option-btn')[qData.answer];
      if (rightBtn) rightBtn.classList.add('correct');
      if (flash) flash.className = 'flash-red';
      showToast('答錯了！時空能量不穩（剩餘 ' + lives + ' 次機會）');
    }

    setTimeout(function () {
      if (flash) flash.className = '';
    }, 550);
    updateHUD();

    setTimeout(function () {
      if (lives <= 0) {
        triggerEnding(false);
        return;
      }
      stageQuestionIndex++;
      if (stageQuestionIndex < qList.length) {
        presentQuestion();
      } else {
        completeStage();
      }
    }, 1250);
  }

  function completeStage() {
    var doneStage = STAGES[currentStageIndex];
    stageRings[currentStageIndex].visible = false;

    if (currentStageIndex < STAGES.length - 1) {
      currentStageIndex++;
      stageRings[currentStageIndex].visible = true;
      currentState = GAME_STATE.TRANSITION;

      $('char-title').textContent = '關卡突破！前往下一站';
      $('dialogue-text').textContent = doneStage.nextHint;
      $('hint-box').classList.add('hidden');

      var box = $('options-container');
      box.innerHTML = '';

      var nextBtn = document.createElement('button');
      nextBtn.className = 'action-btn primary';
      nextBtn.textContent = '前往下一個歷史關卡點';
      nextBtn.onclick = function () {
        playSound('click');
        $('dialogue-panel').classList.add('hidden');
        currentState = GAME_STATE.EXPLORING;
        updateHUD();
        var nextS = STAGES[currentStageIndex];
        targetPlayerPos.set(nextS.pos.x - 0.7, 0.85, nextS.pos.z + 0.7);
      };
      box.appendChild(nextBtn);
    } else {
      triggerEnding(true);
    }
  }

  function triggerEnding(isSuccess) {
    currentState = GAME_STATE.ENDING;
    $('dialogue-panel').classList.add('hidden');
    $('ending-modal').classList.remove('hidden');

    var titleEl = $('ending-title');
    var storyEl = $('ending-story');
    var roleLabel = playerGender === 'female' ? '你（穿越少女旅人）' : '你（穿越少年旅人）';

    if (isSuccess) {
      titleEl.textContent = '🎉 穿越成功！順利回到未來！';
      titleEl.style.color = '#4ade80';
      storyEl.textContent = roleLabel + '在四位歷史人物的見證下集滿時空能量（總分：' + score + ' 分），淡水河畔的時空裂縫重新亮起，你一步跨入光門，平安回到未來！';
    } else {
      var failedS = STAGES[currentStageIndex];
      titleEl.textContent = '💀 穿越失敗：未能生還回到未來……';
      titleEl.style.color = '#f87171';
      storyEl.textContent = roleLabel + '在此次穿越中失去足夠的時空能量——' + failedS.tragicEnding + '（總分：' + score + ' 分）';
    }

    var listEl = $('review-list');
    listEl.innerHTML = '';
    answeredHistory.forEach(function (item, i) {
      var card = document.createElement('div');
      card.className = 'review-card ' + (item.isCorrect ? 'pass' : 'fail');
      card.innerHTML =
        '<div class="review-header">' + (i + 1) + '. [' + item.stageName + '] ' + (item.isCorrect ? '✅ 答對' : '❌ 答錯') + '</div>' +
        '<div><strong>題目：</strong>' + item.question + '</div>' +
        '<div>你的答案：' + item.userAnswer + ' ｜ <strong>正確答案：' + item.correctAnswer + '</strong></div>' +
        '<div class="review-exp">📖 <strong>背景講解：</strong>' + item.explanation + '</div>';
      listEl.appendChild(card);
    });
  }

  var clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);
    var delta = Math.min(clock.getDelta(), 0.1);
    var elapsed = clock.getElapsedTime();

    // WASD 行走（依目前相機水平方位 yawAngle 計算前進、後退、左移、右移）
    if (currentState === GAME_STATE.EXPLORING) {
      var moveForward = (keysPressed.w ? 1 : 0) - (keysPressed.s ? 1 : 0);
      var moveRight = (keysPressed.d ? 1 : 0) - (keysPressed.a ? 1 : 0);

      if (moveForward !== 0 || moveRight !== 0) {
        // 相機從 (sin(yaw), cos(yaw)) 看向原點，故畫面「往前」向量為 (-sin(yaw), -cos(yaw))
        var fwdX = -Math.sin(yawAngle);
        var fwdZ = -Math.cos(yawAngle);
        var rightX = Math.cos(yawAngle);
        var rightZ = -Math.sin(yawAngle);

        var dirX = fwdX * moveForward + rightX * moveRight;
        var dirZ = fwdZ * moveForward + rightZ * moveRight;
        var len = Math.hypot(dirX, dirZ) || 1;
        dirX /= len;
        dirZ /= len;

        var speed = 4.2 * delta;
        playerGroup.position.x += dirX * speed;
        playerGroup.position.z += dirZ * speed;
        playerGroup.position.y = 0.85 + Math.abs(Math.sin(elapsed * 14)) * 0.1;
        playerGroup.rotation.y = Math.atan2(dirX, dirZ);

        // 鍵盤行走時同步更新目標點，避免與點擊移動拉扯
        targetPlayerPos.copy(playerGroup.position);
      } else if (playerGroup.position.distanceTo(targetPlayerPos) > 0.05) {
        var stepVec = new THREE.Vector3().subVectors(targetPlayerPos, playerGroup.position);
        playerGroup.rotation.y = Math.atan2(stepVec.x, stepVec.z);
        playerGroup.position.lerp(targetPlayerPos, 5 * delta);
        playerGroup.position.y = 0.85 + Math.abs(Math.sin(elapsed * 12)) * 0.1;
      }
    }

    stageRings.forEach(function (ring) {
      if (ring.visible) {
        var s = 1 + Math.sin(elapsed * 4) * 0.15;
        ring.scale.set(s, s, 1);
      }
    });

    npcMeshes.forEach(function (npc, idx) {
      npc.position.y = STAGES[idx].pos.y + Math.sin(elapsed * 2 + idx) * 0.05;
    });

    // 相機跟隨玩家並依滑鼠拖曳的 yawAngle 與 camPitch 轉換方位
    var horizDist = Math.cos(camPitch) * camRadius;
    var vertDist = Math.sin(camPitch) * camRadius;
    var desiredCamPos = new THREE.Vector3(
      playerGroup.position.x + Math.sin(yawAngle) * horizDist,
      playerGroup.position.y + vertDist,
      playerGroup.position.z + Math.cos(yawAngle) * horizDist
    );
    camera.position.lerp(desiredCamPos, 6 * delta);
    camera.lookAt(playerGroup.position.x, playerGroup.position.y + 0.6, playerGroup.position.z);

    renderer.render(scene, camera);
  }

  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  if ($('gender-male')) {
    $('gender-male').addEventListener('click', function () {
      playSound('click');
      playerGender = 'male';
      $('gender-male').classList.add('active');
      $('gender-female')?.classList.remove('active');
      applyPlayerGenderAppearance();
    });
  }

  if ($('gender-female')) {
    $('gender-female').addEventListener('click', function () {
      playSound('click');
      playerGender = 'female';
      $('gender-female').classList.add('active');
      $('gender-male')?.classList.remove('active');
      applyPlayerGenderAppearance();
    });
  }

  if ($('start-game-btn')) {
    $('start-game-btn').addEventListener('click', function () {
      playSound('click');
      if ($('intro-modal')) $('intro-modal').classList.add('hidden');
      currentState = GAME_STATE.EXPLORING;
      updateHUD();
      var s0 = STAGES[0];
      targetPlayerPos.set(s0.pos.x - 0.8, 0.85, s0.pos.z + 0.8);
      showToast('使用 WASD 或點擊地面行走、滑鼠拖曳轉向，靠近「鄭成功」後點擊或按 E 對話！');
    });
  }

  if ($('restart-btn')) {
    $('restart-btn').addEventListener('click', function () {
      window.location.reload();
    });
  }

  initQuestions();
  animate();
})();