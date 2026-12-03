/* ============================================================
   数据与模块定义
   - DEFAULT_STATE：首次打开时的示例数据（全部可编辑、可删除）
   - MODULES：内容型模块的字段配置（表单/卡片自动渲染）
   ============================================================ */
const STORAGE_KEY = "yw-teacher-workbench-v2";
const UNITS = ["第一单元","第二单元","第三单元","第四单元","第五单元","第六单元","整本书阅读"];

/* 语文试卷小题结构：A 卷 100 分 + B 卷 50 分，用于小题成绩导入与学情分析 */
const CHINESE_QUESTIONS = [
  { key:"A1", section:"A", label:"A卷第 1-2 题", full:20, kp:"积累与运用" },
  { key:"A2", section:"A", label:"A卷第 3 题（1）", full:8, kp:"文言文阅读" },
  { key:"A3", section:"A", label:"A卷第 3 题（2）", full:8, kp:"文言文阅读" },
  { key:"A4", section:"A", label:"A卷第 4 题（1）", full:8, kp:"现代文阅读" },
  { key:"A5", section:"A", label:"A卷第 4 题（2）", full:8, kp:"现代文阅读" },
  { key:"A6", section:"A", label:"A卷第 4 题（3）", full:8, kp:"现代文阅读" },
  { key:"A7", section:"A", label:"A卷第 5 题（作文）", full:40, kp:"作文" },
  { key:"B1", section:"B", label:"B卷第 1 题（1）", full:4, kp:"诗歌鉴赏" },
  { key:"B2", section:"B", label:"B卷第 1 题（2）", full:4, kp:"诗歌鉴赏" },
  { key:"B3", section:"B", label:"B卷第 2 题 B3", full:4, kp:"课外文言文" },
  { key:"B4", section:"B", label:"B卷第 2 题（1）", full:4, kp:"课外文言文" },
  { key:"B5", section:"B", label:"B卷第 2 题（2）", full:4, kp:"课外文言文" },
  { key:"B6", section:"B", label:"B卷第 3 题（一）B6", full:4, kp:"现代文阅读" },
  { key:"B7", section:"B", label:"B卷第 3 题（一）（1）", full:4, kp:"现代文阅读" },
  { key:"B8", section:"B", label:"B卷第 3 题（二）（1）", full:3, kp:"现代文阅读" },
  { key:"B9", section:"B", label:"B卷第 3 题（二）（2）", full:3, kp:"现代文阅读" },
  { key:"B10", section:"B", label:"B卷第 3 题（二）（3）", full:3, kp:"现代文阅读" },
  { key:"B11", section:"B", label:"B卷第 3 题（二）（4）", full:3, kp:"现代文阅读" },
  { key:"B12", section:"B", label:"B卷第 4 题（1）", full:3, kp:"名著阅读" },
  { key:"B13", section:"B", label:"B卷第 4 题（2）", full:3, kp:"名著阅读" },
  { key:"B14", section:"B", label:"B卷第 4 题（3）", full:4, kp:"名著阅读" },
];

/* 班级学生名单（班级序号 + 姓名），成绩录入与导入模板统一使用 */
const STUDENT_ROSTER = [
  { no:1,  name:"陈佳乐" }, { no:2,  name:"陈语凡" }, { no:3,  name:"陈语菲" },
  { no:4,  name:"陈紫嫕" }, { no:5,  name:"成灏严" }, { no:6,  name:"付迦然" },
  { no:7,  name:"付鑫豪" }, { no:8,  name:"何雨檬" }, { no:9,  name:"胡夏天" },
  { no:10, name:"胡亦辰" }, { no:11, name:"胡语菲" }, { no:12, name:"敬可心" },
  { no:13, name:"李晨榽" }, { no:14, name:"李佳琪" }, { no:15, name:"李家兴" },
  { no:16, name:"李玮琦" }, { no:17, name:"李雨菲" }, { no:18, name:"廖艺潇" },
  { no:19, name:"廖予铠" }, { no:20, name:"刘谦释" }, { no:21, name:"柳怀蕊" },
  { no:22, name:"罗嘉豪" }, { no:23, name:"毛宇豪" }, { no:24, name:"牟培荣" },
  { no:25, name:"倪心橙" }, { no:26, name:"努如拉·赛买尔" }, { no:27, name:"庞骏翔" },
  { no:28, name:"佘子豪" }, { no:29, name:"苏晨希" }, { no:30, name:"王其灏" },
  { no:31, name:"王诗悦" }, { no:32, name:"王籽衡" }, { no:33, name:"肖顺铭" },
  { no:34, name:"杨洋（男）" }, { no:35, name:"杨雨菲" }, { no:36, name:"杨韵" },
  { no:37, name:"袁浩宇" }, { no:38, name:"张家霖" }, { no:39, name:"张艺城" },
];
/* 按名单生成成绩行；scoreMap 以姓名为键，值形如 [A卷分, B卷分] */
function buildRosterRows(scoreMap){
  return STUDENT_ROSTER.map((s, i) => {
    const sc = scoreMap[s.name];
    return { id:i+1, no:String(s.no), name:s.name, a: sc ? sc[0] : null, b: sc ? sc[1] : null };
  });
}

const DEFAULT_STATE = {
  view: "home",
  profile: { name:"王雅琴", subject:"语文", grade:"八年级", classes:["初2026级4班"], school:"成都教科院附中（成都高新中学）一街校区" },

  todos: [
    { id: 101, text:"批改初二(3)班作文《那一次，我长大了》", note:"还剩 18 份未批", level:"high", done:false },
    { id: 102, text:"完善《济南的冬天》课件动画与配乐", note:"情境导入 · 朗读指导", level:"mid", done:false },
    { id: 103, text:"录入期中考试语文成绩并核对总分", note:"A卷100 + B卷50", level:"high", done:true },
    { id: 104, text:"准备《朝花夕拾》名著导读活动方案", note:"思维导图 + 人物卡片", level:"mid", done:false },
    { id: 105, text:"整理第三单元现代文阅读错题清单", note:"周五讲评课使用", level:"low", done:false },
  ],

  /* ---------- 备课与教学设计 ---------- */
  design: [
    { id: 201, title:"第一单元：四季美景", unit:"第一单元", teacher:"王雅琴", grade:"八年级", volume:"上册", status:"已完成",
      curriculum:"《义务教育语文课程标准》要求：欣赏文学作品，有自己的情感体验，初步领悟作品内涵，从中获得对自然、社会、人生的有益启示；品味作品中富于表现力的语言。",
      textbook:"本单元以“四季美景”为主题，选编《春》《济南的冬天》《雨的四季》及古代诗歌四首。三篇散文均以细腻的景物描写抒发情感，是学习写景抒情的重要范例。",
      unitGoals:"1. 语言建构与运用：积累景物描写词语，学习比喻、拟人的表达。\n2. 思维发展与提升：梳理写景层次，把握景物特征。\n3. 审美鉴赏与创造：感受自然之美，体会情景交融。\n4. 文化传承与理解：诵读古诗，感受传统文化中的自然情怀。",
      designPlan:"以“为校园四季写一篇写景散文”为核心任务，安排 4 课时：单篇精读 2 课时，自读课文 1 课时，写作实践 1 课时。",
      l1Title:"第一课时：《春》",
      l1Goals:"1. 有感情地朗读课文，把握重音与停连。\n2. 品味比喻、拟人等修辞的表达效果。\n3. 学习抓住景物特征、多角度描写的方法。",
      l1Key:"重点：赏析“春草图”“春花图”的语言。\n难点：由景入情，体会作者对春天的热爱与赞美。",
      l1Process:"环节一：复习导入\n1. 导入提问：你眼中的春天是什么样子？用一个词概括。\n环节二：初读感知\n1. 自由朗读，圈画五幅春景图。\n环节三：精读品析\n1. 小组合作赏析“春草图”“春花图”的语言。\n2. 仿照句式写一段秋景。\n作业设计：背诵全文；完成仿写片段 200 字。",
      l1Board:"春\n盼春 → 绘春（草、花、风、雨、人）→ 赞春",
      l1Reflection:"朗读指导到位，学生对“钻”“闹”等词的品析较到位；仿写时间略紧，下次提前给出句式支架。",
      l1Images:[],
      l2Title:"第二课时：《济南的冬天》",
      l2Goals:"1. 学习抓住景物特点写景的方法。\n2. 体会拟人、比喻的表达效果。\n3. 感受作者对济南冬天的喜爱之情。",
      l2Key:"重点：品味“温晴”的城市特点。\n难点：体会情景交融的写法。",
      l2Process:"环节一：复习导入\n1. 导入提问：北国的冬天给你什么印象？\n环节二：整体感知\n1. 找出总写句“济南真得算个宝地”。\n环节三：研读品析\n1. 梳理山景、水景的描写层次。\n2. 圈画拟人句并批注。\n作业设计：仿写家乡的一处冬景，300 字。",
      l2Board:"济南的冬天\n总写：温晴 → 分写：山（秀气）· 水（清亮）→ 赞美",
      l2Reflection:"对比导入效果好；拟人句批注需示范，部分学生仍停留在表面。",
      l2Images:[] },
    { id: 202, title:"第二单元：至爱亲情", unit:"第二单元", teacher:"王雅琴", grade:"八年级", volume:"上册", status:"待审",
      curriculum:"课标要求：阅读叙事性作品，了解事件梗概，能简单描述印象深刻的人物与场景；品味富有表现力的语言，体会作者的情感态度。",
      textbook:"本单元以“至爱亲情”为主题，选编《秋天的怀念》《散步》《散文诗二首》。文章多从生活小事切入，在细节中见深情，适合训练圈点批注与朗读体味。",
      unitGoals:"1. 学习通过细节描写表现亲情的写法。\n2. 把握文章情感线索，体会含蓄深沉的情感。\n3. 联系生活，学会感恩与表达。",
      designPlan:"以“为家人写一封短信”为单元任务，安排 3 课时：精读《秋天的怀念》1 课时，《散步》1 课时，读写结合 1 课时。",
      l1Title:"第一课时：《秋天的怀念》",
      l1Goals:"1. 有感情地朗读，把握情感变化。\n2. 品味细节描写，理解母亲的形象。\n3. 体会“好好儿活”的深意。",
      l1Key:"重点：细节描写的作用。\n难点：理解作者从绝望到新生的情感转变。",
      l1Process:"环节一：复习导入\n1. 导入提问：你与母亲之间最难忘的一个细节是什么？\n环节二：初读感知\n1. 梳理三次看花的情节。\n环节三：精读品析\n1. 圈画母亲的动作、语言、神态描写并批注。\n2. 讨论结尾“好好儿活”的含义。\n作业设计：摘抄两处细节描写并写批注。",
      l1Board:"秋天的怀念 · 史铁生\n看花（三）→ 母爱（细节）→ 好好儿活",
      l1Reflection:"学生被文本打动，批注质量较好；结尾主题升华可再留足讨论时间。",
      l1Images:[],
      l2Title:"第二课时：《散步》",
      l2Goals:"1. 把握文章线索与结构。\n2. 品味对称句、景物描写的表达效果。\n3. 体会尊老爱幼的家庭美德。",
      l2Key:"重点：对称句的赏析。\n难点：理解“整个世界”的象征意义。",
      l2Process:"环节一：复习导入\n1. 导入提问：一家人散步时通常会发生什么？\n环节二：整体感知\n1. 梳理分歧的产生与解决。\n环节三：品读探究\n1. 赏析对称句与结尾景物描写。\n作业设计：为家人写一段 100 字的亲情片段。",
      l2Board:"散步 · 莫怀戚\n分歧 → 谦让 → 整个世界",
      l2Reflection:"",
      l2Images:[] },
    { id: 203, title:"整本书阅读：《朝花夕拾》", unit:"整本书阅读", teacher:"王雅琴", grade:"八年级", volume:"上册", status:"草案",
      curriculum:"课标要求：每学年阅读两三部名著，掌握精读、略读和浏览的方法；能对作品中感人的情境和形象说出自己的体验。",
      textbook:"《朝花夕拾》是鲁迅的回忆性散文集，共十篇。以“童年—少年—青年”为序，温情回忆与理性批判并存，适合开展人物卡片与专题探究。",
      unitGoals:"1. 了解写作背景与篇目结构。\n2. 学习用人物卡片梳理形象。\n3. 体会双重视角下的温情与批判。",
      designPlan:"安排 4 周共读：导读课 1 课时，每周推进两篇，专题交流 1 课时，成果展示 1 课时。",
      l1Title:"第一课时：导读课",
      l1Goals:"1. 激发阅读兴趣。\n2. 了解作者与成书背景。\n3. 制定个人阅读计划。",
      l1Key:"重点：篇目主题分类。\n难点：理解回忆性散文的双重视角。",
      l1Process:"环节一：复习导入\n1. 封面猜读：从书名你想到什么？\n环节二：整体感知\n1. 浏览目录，按童年、少年、青年分类。\n环节三：方法指导\n1. 示范制作长妈妈人物卡片。\n作业设计：制定四周阅读计划，完成前两篇批注。",
      l1Board:"朝花夕拾 · 鲁迅\n回忆 → 温情与批判并存",
      l1Reflection:"",
      l1Images:[],
      l2Title:"第二课时：专题探究",
      l2Goals:"1. 围绕专题深入研读。\n2. 学会用证据支撑观点。\n3. 形成小组成果。",
      l2Key:"重点：专题选择与证据梳理。\n难点：观点的提炼与表达。",
      l2Process:"环节一：复习导入\n1. 交流阅读困惑。\n环节二：专题研讨\n1. 分组确定专题：人物、风俗、批判。\n环节三：成果展示\n1. 小组汇报，互评补充。\n作业设计：完成专题小论文 500 字。",
      l2Board:"专题探究\n人物 · 风俗 · 批判 → 证据 → 观点",
      l2Reflection:"",
      l2Images:[] },
    { id: 204, title:"第一单元：热爱生活，热爱写作", unit:"第一单元", teacher:"王雅琴", grade:"八年级", volume:"上册", status:"草案",
      curriculum:"课标要求：写作要有真情实感，力求表达自己对自然、社会、人生的感受与思考；多角度观察生活，发现生活中的丰富素材。",
      textbook:"本单元写作专题强调从生活中选材，用细节把事件写具体，为后续写人记事打基础。",
      unitGoals:"1. 学会从生活中选取写作素材。\n2. 运用细节描写把事件写具体。\n3. 表达真情实感。",
      designPlan:"安排 2 课时：写作指导 1 课时，讲评修改 1 课时，中间穿插片段练笔。",
      l1Title:"第一课时：写作指导",
      l1Goals:"1. 明确选材标准。\n2. 掌握细节描写的基本方法。\n3. 完成片段写作。",
      l1Key:"重点：素材选择。\n难点：细节描写的落点。",
      l1Process:"环节一：复习导入\n1. 交流：最近让你心动的一个瞬间。\n环节二：范文引路\n1. 赏析细节片段，归纳方法。\n环节三：当堂练笔\n1. 列提纲，写 200 字片段。\n作业设计：完成片段并自评。",
      l1Board:"选材 → 细节 → 真情",
      l1Reflection:"",
      l1Images:[],
      l2Title:"第二课时：讲评与修改",
      l2Goals:"1. 学会依据量表互评。\n2. 能针对问题进行修改。",
      l2Key:"重点：评价量表的使用。\n难点：修改的针对性。",
      l2Process:"环节一：复习导入\n1. 回顾选材与细节方法。\n环节二：佳作赏析\n1. 展示优秀片段，提炼亮点。\n环节三：互评修改\n1. 依据量表互评并二次修改。\n作业设计：完成作文全文 600 字。",
      l2Board:"讲评 → 修改\n量表：选材 · 细节 · 真情",
      l2Reflection:"",
      l2Images:[] },
  ],

  /* ---------- 课件制作与课堂活动 ---------- */
  courseware: [
    { id: 301, title:"《春》朗读指导课件", related:"《春》", form:"朗读指导", status:"已完成",
      note:"标注重音、停连与语气变化，配春景图片 12 张，含示范音频。" },
    { id: 302, title:"《济南的冬天》情境导入", related:"《济南的冬天》", form:"情境导入", status:"制作中",
      note:"用一组济南冬日实景图对比北国雪景，引出“温晴”这一总特征。" },
    { id: 303, title:"《朝花夕拾》人物思维导图", related:"《朝花夕拾》", form:"思维导图", status:"待制作",
      note:"长妈妈、藤野先生、范爱农、衍太太四个人物分支，配原文依据。" },
    { id: 304, title:"《论语》十二章角色扮演", related:"《论语》十二章", form:"角色扮演", status:"待制作",
      note:"四人小组分饰孔子与弟子，用现代情境演绎章句，最后回归原文。" },
    { id: 305, title:"第三单元随堂检测", related:"第三单元", form:"随堂检测", status:"已完成",
      note:"10 道选择题 + 2 道简答题，覆盖说明方法与语言赏析。" },
  ],

  /* ---------- 作业与练习设计 ---------- */
  homework: [
    { id: 401, title:"《春》字词积累与课文背诵", hwtype:"基础巩固", cls:"初二(3)班", due:"2026-11-29", minutes:20, status:"批改中",
      note:"易错字“酝酿、宛转、抖擞”各写两遍，背诵 1-7 自然段。" },
    { id: 402, title:"现代文阅读训练（一）", hwtype:"阅读理解", cls:"初二(3)班", due:"2026-11-30", minutes:30, status:"已布置",
      note:"选取《秋天的怀念》片段，4 道题，重点训练概括与赏析。" },
    { id: 403, title:"随笔：校园一角", hwtype:"写作", cls:"初二(5)班", due:"2026-12-01", minutes:40, status:"待布置",
      note:"400 字以上，要求用两种以上描写方法，突出一个细节。" },
    { id: 404, title:"《朝花夕拾》阅读批注", hwtype:"名著阅读", cls:"初二(5)班", due:"2026-12-03", minutes:25, status:"已布置",
      note:"完成《狗·猫·鼠》批注，每人至少写出两处疑问。" },
    { id: 405, title:"《济南的冬天》课后练习", hwtype:"阅读理解", cls:"初二(3)班", due:"2026-11-20", minutes:25, status:"已完成",
      note:"已全批全改，讲评时重点讲解第 3 题的景物描写作用。" },
  ],

  /* ---------- 作文与批改 ---------- */
  composition: [
    { id: 501, title:"校园的秋天", student:"陈佳乐", genre:"记叙文", score:44, status:"已批改",
      comment:"选材贴近生活，银杏叶飘落的细节写得生动。若能补上人物的心理变化，情感会更饱满。" },
    { id: 502, title:"那一次，我长大了", student:"陈语凡", genre:"记叙文", score:null, status:"待批改",
      comment:"" },
    { id: 503, title:"我眼中的语文", student:"陈语菲", genre:"散文", score:41, status:"已批改",
      comment:"语言有灵气，比喻新颖。结构上注意首尾呼应，中间段落可再分层。" },
    { id: 504, title:"成长的味道", student:"陈紫嫕", genre:"记叙文", score:null, status:"批改中",
      comment:"已读，正在写旁批。" },
    { id: 505, title:"父亲的手", student:"付鑫豪", genre:"记叙文", score:47, status:"已批改",
      comment:"细节描写非常动人，手的纹理与动作贯穿全文，情感真挚。可作为范文讲评。" },
  ],

  /* ---------- 编题中心 ---------- */
  question: [
    { id: 601, title:"《春》修辞手法辨析", qtype:"选择题", point:"比喻与拟人的区别", diff:"易", source:"原创",
      stem:"下列句子中，修辞手法与其他三项不同的一项是（ ）\nA. 小草偷偷地从土里钻出来。\nB. 红的像火，粉的像霞。\nC. 春天像刚落地的娃娃。\nD. 鸟儿呼朋引伴地卖弄清脆的喉咙。",
      answer:"B。B 为比喻（明喻），其余为拟人。" },
    { id: 602, title:"《济南的冬天》语言赏析", qtype:"现代文阅读", point:"景物描写的作用", diff:"中", source:"校本作业",
      stem:"“这一圈小山在冬天特别可爱，好像是把济南放在一个小摇篮里。”请从修辞角度赏析这句话的表达效果。",
      answer:"运用比喻和拟人，把济南四周的小山比作摇篮，写出小山环抱的温暖安适，表达作者的喜爱之情。" },
    { id: 603, title:"《论语》十二章翻译", qtype:"文言翻译", point:"文言实词与句式", diff:"中", source:"教材课后",
      stem:"翻译句子：学而不思则罔，思而不学则殆。",
      answer:"只学习却不思考，就会迷惑；只思考却不学习，就会疑惑。" },
    { id: 604, title:"说明方法综合运用", qtype:"综合性学习", point:"说明方法及作用", diff:"难", source:"原创",
      stem:"请以“我们的校园”为对象，运用列数字和打比方两种说明方法写一段 100 字左右的说明文字。",
      answer:"评分要点：①两种说明方法各 2 分；②对象特征明确 3 分；③语言准确简洁 3 分。" },
  ],

  /* ---------- 现代文阅读 ---------- */
  reading: [
    { id: 701, title:"《从百草园到三味书屋》", author:"鲁迅", genre:"散文", focus:"景物描写与情感变化", count:4, rate:86, status:"已讲评" },
    { id: 702, title:"《背影》", author:"朱自清", genre:"散文", focus:"细节描写与父子深情", count:4, rate:78, status:"已使用" },
    { id: 703, title:"《中国石拱桥》", author:"茅以升", genre:"说明文", focus:"说明方法及作用", count:4, rate:92, status:"未使用" },
    { id: 704, title:"《秋天的怀念》", author:"史铁生", genre:"散文", focus:"人物描写与情感体悟", count:5, rate:81, status:"已讲评" },
  ],

  /* ---------- 名著导读 ---------- */
  classics: [
    { id: 801, title:"《朝花夕拾》", author:"鲁迅", cycle:"第 9-12 周", progress:62, status:"进行中",
      activity:"人物卡片制作 + 主题手抄报；每周一次读书分享，评选“最佳讲述者”。" },
    { id: 802, title:"《西游记》", author:"吴承恩", cycle:"第 9-18 周", progress:35, status:"进行中",
      activity:"取经路线图绘制 + 精读“三打白骨精”，小组辩论孙悟空该不该被赶走。" },
    { id: 803, title:"《红星照耀中国》", author:"埃德加·斯诺", cycle:"第 13-16 周", progress:0, status:"未开始",
      activity:"新闻采访模拟：以记者身份采访书中人物，撰写人物通讯。" },
  ],

  /* ---------- 学生评价 ---------- */
  evaluation: [
    { id: 901, title:"课堂表现 · 陈佳乐", student:"陈佳乐", type:"课堂表现", date:"2026-11-25",
      content:"朗读富有感情，能主动补充同学发言，建议在概括题上更精炼。" },
    { id: 902, title:"进步之星 · 付迦然", student:"付迦然", type:"进步之星", date:"2026-11-24",
      content:"本次作文结构清晰，比上次进步明显，继续保持积累。" },
    { id: 903, title:"需要关注 · 敬可心", student:"敬可心", type:"需要关注", date:"2026-11-22",
      content:"文言基础薄弱，A 卷失分较多。已与其约定每天 10 分钟字词默写，下周检查。" },
  ],

  /* ---------- 考试成绩（A卷100 + B卷50 = 150） ---------- */
  exams: [
    { id:"e1", name:"第一次月考", type:"月考", date:"2026-10-18", cls:"初2026级4班", rows: buildRosterRows({
      "陈佳乐":[82,39], "陈语凡":[71,33], "陈语菲":[88,44], "陈紫嫕":[74,35], "成灏严":[65,30],
      "付迦然":[52,21], "付鑫豪":[90,46], "何雨檬":[68,32], "胡夏天":[80,38], "胡亦辰":[60,26],
      "胡语菲":[86,42], "敬可心":[49,19], "李晨榽":[75,34], "罗嘉豪":[83,39],
    }) },
    { id:"e2", name:"期中考试", type:"期中考试", date:"2026-11-15", cls:"初2026级4班", rows: buildRosterRows({
      "陈佳乐":[88,42], "陈语凡":[76,35], "陈语菲":[92,46], "陈紫嫕":[81,38], "成灏严":[69,31],
      "付迦然":[58,24], "付鑫豪":[95,48], "何雨檬":[72,33], "胡夏天":[84,40], "胡亦辰":[63,27],
      "胡语菲":[90,44], "敬可心":[55,22], "李晨榽":[79,36], "罗嘉豪":[87,41],
    }) },
  ],
  /* ---------- 账号 · 学期 · 课表 ---------- */
  auth: { loggedIn:false, username:"王雅琴", password:"123456" },
  semester: { year:"2026-2027", term:"第一学期", start:"2026-09-01", end:"2027-01-25", weeks:20 },
  schedule: [
    { id:1, day:1, period:"第 1 节", cls:"初2026级4班", topic:"《春》精读", room:"教学楼 302" },
    { id:2, day:1, period:"第 3 节", cls:"初2026级4班", topic:"《济南的冬天》", room:"教学楼 302" },
    { id:3, day:2, period:"第 2 节", cls:"初2026级4班", topic:"作文指导：校园的秋天", room:"教学楼 302" },
    { id:4, day:3, period:"第 4 节", cls:"初2026级4班", topic:"《雨的四季》自读", room:"教学楼 302" },
    { id:5, day:4, period:"第 1 节", cls:"初2026级4班", topic:"名著导读《朝花夕拾》", room:"图书馆" },
    { id:6, day:5, period:"第 3 节", cls:"初2026级4班", topic:"单元复习与检测", room:"教学楼 302" },
    { id:7, day:6, period:"第 1 节", cls:"初2026级4班", topic:"周末阅读分享（线上）", room:"线上" },
  ],

  /* ---------- 资源库 ---------- */
  resources: [
    { id:101, name:"《春》朗读指导课件", category:"课件", type:"pptx", size:0, tags:["第一单元","朗读"], favorite:true, note:"标注重音、停连与语气变化，含示范音频。", createdAt:"2026-11-20", dataUrl:"" },
    { id:102, name:"第一单元检测卷（含答案）", category:"试卷", type:"pdf", size:0, tags:["第一单元","检测"], favorite:false, note:"A 卷 100 分 + B 卷 50 分。", createdAt:"2026-11-18", dataUrl:"" },
    { id:103, name:"《朝花夕拾》人物卡片模板", category:"素材", type:"png", size:0, tags:["名著","人物"], favorite:true, note:"长妈妈、藤野先生等人物卡片。", createdAt:"2026-11-15", dataUrl:"" },
    { id:104, name:"第二单元教案（至爱亲情）", category:"教案", type:"docx", size:0, tags:["第二单元","教案"], favorite:false, note:"含两课时设计与板书。", createdAt:"2026-11-12", dataUrl:"" },
  ],

  /* ---------- 班级与学生档案 ---------- */
  classes: [{
    id:"c1", name:"初2026级4班", grade:"八年级", room:"教学楼 302",
    students: STUDENT_ROSTER.map(s => ({ no:s.no, name:s.name, gender:"", tag:"", note:"" })),
  }],

  /* ---------- 教材目录 ---------- */
  textbook: [
    { id:1, unit:"第一单元", theme:"四季美景", lessons:[
      { title:"春", author:"朱自清", type:"教读", done:true },
      { title:"济南的冬天", author:"老舍", type:"教读", done:true },
      { title:"雨的四季", author:"刘湛秋", type:"自读", done:false },
      { title:"古代诗歌四首", author:"曹操 等", type:"诵读", done:false },
    ]},
    { id:2, unit:"第二单元", theme:"至爱亲情", lessons:[
      { title:"秋天的怀念", author:"史铁生", type:"教读", done:true },
      { title:"散步", author:"莫怀戚", type:"教读", done:false },
      { title:"散文诗二首", author:"泰戈尔 冰心", type:"自读", done:false },
      { title:"《世说新语》二则", author:"刘义庆", type:"文言", done:false },
    ]},
    { id:3, unit:"第三单元", theme:"学习生活", lessons:[
      { title:"从百草园到三味书屋", author:"鲁迅", type:"教读", done:true },
      { title:"往事依依", author:"于漪", type:"自读", done:false },
      { title:"再塑生命的人", author:"海伦·凯勒", type:"自读", done:false },
      { title:"《论语》十二章", author:"孔子及其弟子", type:"文言", done:false },
    ]},
    { id:4, unit:"第四单元", theme:"人生之舟", lessons:[
      { title:"纪念白求恩", author:"毛泽东", type:"教读", done:false },
      { title:"植树的牧羊人", author:"让·乔诺", type:"教读", done:false },
      { title:"走一步，再走一步", author:"莫顿·亨特", type:"自读", done:false },
      { title:"诫子书", author:"诸葛亮", type:"文言", done:false },
    ]},
    { id:5, unit:"第五单元", theme:"动物与人", lessons:[
      { title:"猫", author:"郑振铎", type:"教读", done:false },
      { title:"动物笑谈", author:"康拉德·劳伦兹", type:"自读", done:false },
      { title:"狼", author:"蒲松龄", type:"文言", done:false },
    ]},
    { id:6, unit:"第六单元", theme:"想象之翼", lessons:[
      { title:"皇帝的新装", author:"安徒生", type:"教读", done:false },
      { title:"天上的街市", author:"郭沫若", type:"教读", done:false },
      { title:"女娲造人", author:"袁珂", type:"自读", done:false },
      { title:"寓言四则", author:"伊索 等", type:"自读", done:false },
    ]},
  ],

  /* ---------- 组卷 ---------- */
  papers: [
    { id:1, title:"第一单元基础检测卷", qids:[601,602,603], note:"课内基础 + 语言赏析", createdAt:"2026-11-18" },
  ],

  /* ---------- 评语库 ---------- */
  comments: [
    { id:1, scene:"作文", text:"选材贴近生活，细节描写生动；若能补充人物的心理变化，情感会更饱满。" },
    { id:2, scene:"作文", text:"结构清晰，首尾呼应；建议中间段落再分层，让叙事节奏更从容。" },
    { id:3, scene:"作业", text:"基础扎实，书写工整；注意文言实词的积累与迁移运用。" },
    { id:4, scene:"作业", text:"完成度较好，个别题目审题不够细致，建议圈画题干关键词后再作答。" },
    { id:5, scene:"家校", text:"孩子近期课堂参与积极，建议每天保持 15—20 分钟课外阅读，并及时交流阅读感受。" },
    { id:6, scene:"课堂", text:"朗读富有感情，能主动补充同学发言，概括题上可以再精炼一些。" },
  ],

  /* ---------- 阅读 / 写作记录 ---------- */
  readLogs: [
    { id:1, student:"陈佳乐", title:"《朝花夕拾》", type:"整本书", date:"2026-11-24", minutes:40, progress:60, note:"读完《狗·猫·鼠》，完成两处批注。" },
    { id:2, student:"陈语菲", title:"《西游记》", type:"整本书", date:"2026-11-23", minutes:35, progress:45, note:"梳理取经路线图，重点读“三打白骨精”。" },
    { id:3, student:"付鑫豪", title:"《秋天的怀念》", type:"单篇", date:"2026-11-22", minutes:20, progress:100, note:"圈画母亲的动作描写并批注。" },
  ],
  writeLogs: [
    { id:1, student:"陈佳乐", title:"校园的秋天", genre:"记叙文", words:620, score:44, date:"2026-11-20", note:"银杏叶细节生动，情感真挚。" },
    { id:2, student:"陈语菲", title:"我眼中的语文", genre:"散文", words:580, score:41, date:"2026-11-19", note:"语言有灵气，结构可再分层。" },
    { id:3, student:"付鑫豪", title:"父亲的手", genre:"记叙文", words:650, score:47, date:"2026-11-18", note:"细节描写动人，可作为范文。" },
  ],

  /* ---------- 回收站 ---------- */
  trash: [],

  currentExam: "e2",
};

/* ============================================================
   图标库（Lucide 线性图标，stroke 跟随 currentColor）
   ============================================================ */
const ICONS = {
  home:'<path d="M4 11.5 12 5l8 6.5"/><path d="M6 10.5V19h12v-8.5"/>',
  grid:'<rect x="4" y="4" width="7" height="7" rx="1.6"/><rect x="13" y="4" width="7" height="7" rx="1.6"/><rect x="4" y="13" width="7" height="7" rx="1.6"/><rect x="13" y="13" width="7" height="7" rx="1.6"/>',
  book:'<path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v14H7.5A2.5 2.5 0 0 0 5 19.5z"/><path d="M5 19.5A2.5 2.5 0 0 1 7.5 17H19v4H7.5A2.5 2.5 0 0 1 5 19.5z"/>',
  "book-open":'<path d="M12 6C10 4.5 6.5 4.5 4 5v14c2.5-.5 6-.5 8 1"/><path d="M12 6c2-1.5 5.5-1.5 8-1v14c-2.5-.5-6-.5-8 1"/>',
  filetext:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>',
  layout:'<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 21h8"/><path d="M12 18v3"/>',
  clipboard:'<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V3h6v1"/><path d="M9 10h6M9 14h4"/>',
  pen:'<path d="M4 20l1.2-4L16 5.2l2.8 2.8L8 19z"/><path d="M14.2 7l2.8 2.8"/>',
  sparkles:'<path d="M12 3.5l1.6 4.2 4.2 1.6-4.2 1.6L12 15l-1.6-4.1L6.2 9.3l4.2-1.6z"/><path d="M18 15l.8 2 2 .8-2 .8L18 20.6l-.8-2-2-.8 2-.8z"/>',
  library:'<path d="M4 5h4v15H4z"/><path d="M10 5h3v15h-3z"/><path d="M15.2 6.2l3.6.9-3.4 12.6-3.6-.9z"/>',
  chart:'<path d="M4 20V4"/><path d="M4 20h16"/><path d="M8 16v-4"/><path d="M12 16v-7"/><path d="M16 16v-2"/>',
  table:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9.5h18"/><path d="M9 9.5V20"/>',
  plus:'<path d="M12 5v14"/><path d="M5 12h14"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.5-4.5"/>',
  close:'<path d="M6 6l12 12M18 6 6 18"/>',
  trash:'<path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/>',
  check:'<path d="M5 12.5 10 17 19 7"/>',
  calendar:'<rect x="4" y="5" width="16" height="16" rx="2.5"/><path d="M4 9.5h16"/><path d="M8 3v4"/><path d="M16 3v4"/>',
  chevron:'<path d="M9 5l7 7-7 7"/>',
  download:'<path d="M12 4v11"/><path d="M7.5 10.5 12 15l4.5-4.5"/><path d="M5 19h14"/>',
  upload:'<path d="M12 20V9"/><path d="M7.5 13.5 12 9l4.5 4.5"/><path d="M5 4h14"/>',
  user:'<circle cx="12" cy="8" r="3.4"/><path d="M5.5 19c.7-3.2 3.2-5 6.5-5s5.8 1.8 6.5 5"/>',
  clock:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14.5 5.5l4 4"/>',
  target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/>',
  printer:'<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="7" rx="2"/><path d="M7 16h10v4H7z"/>',
  flame:'<path d="M12 3c3 3 5 5.5 5 9a5 5 0 0 1-10 0c0-2 1-3.6 2.6-4.6C9 10.4 10.4 6.2 12 3z"/>',
  star:'<path d="M12 3.6l2.6 5.3 5.8.85-4.2 4.1 1 5.8L12 16.9l-5.2 2.75 1-5.8-4.2-4.1 5.8-.85z"/>',
  alert:'<path d="M12 4 3 20h18z"/><path d="M12 10v4"/><path d="M12 17h.01"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  logout:'<path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3"/><path d="M16 8l4 4-4 4"/><path d="M20 12H10"/>',
  folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  tag:'<path d="M20 13 13 20l-9-9V4h7z"/><circle cx="8" cy="8" r="1.4"/>',
  eye:'<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.5"/>',
  restore:'<path d="M4 4v6h6"/><path d="M4.5 10a8 8 0 1 1 1.6 7"/>',
  chat:'<path d="M20 15a3 3 0 0 1-3 3H8l-4 3V6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3z"/>',
  send:'<path d="M21 3 10 14"/><path d="M21 3l-7 18-4-7-7-4z"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  graduation:'<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5"/>',
  archive:'<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11h14V8"/><path d="M10 12h4"/>',
  filter:'<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
};
function icon(name, size=20, sw=1.7){
  const p = ICONS[name] || ICONS.grid;
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
}

/* ============================================================
   内容型模块配置（字段 → 表单 / 卡片自动渲染）
   type: text | textarea | number | select | date
   card: 显示为卡片标签；body: 卡片正文预览；full: 表单占满整行
   ============================================================ */
const MODULES = {
  design: {
    key:"design", name:"备课与教学设计", actionLabel:"教案", icon:"filetext", color:"var(--module-2)",
    desc:"单元教案 · 课标分析 · 两课时设计", titleLabel:"单元", unitName:"份",
    fields:[
      { key:"unit", label:"单元", type:"select", options:UNITS, card:true },
      { key:"status", label:"状态", type:"select", options:["草案","待审","已完成"], card:true },
      { key:"unitGoals", label:"单元目标", type:"textarea", full:true, body:true },
    ],
  },
  courseware: {
    key:"courseware", name:"课件制作与课堂活动", actionLabel:"课件 / 活动", icon:"layout", color:"var(--module-3)",
    desc:"课件 · 导入 · 讨论 · 活动", titleLabel:"课件 / 活动名称", unitName:"项",
    fields:[
      { key:"related", label:"关联课文", type:"text", ph:"《春》", card:true },
      { key:"form", label:"形式", type:"select", options:["情境导入","朗读指导","小组讨论","角色扮演","思维导图","随堂检测","课件美化"], card:true },
      { key:"status", label:"状态", type:"select", options:["待制作","制作中","已完成"], card:true },
      { key:"note", label:"设计说明", type:"textarea", full:true, body:true },
    ],
  },
  homework: {
    key:"homework", name:"作业与练习设计", actionLabel:"作业", icon:"clipboard", color:"var(--module-1)",
    desc:"作业分层 · 截止 · 批改进度", titleLabel:"作业名称", unitName:"项",
    fields:[
      { key:"hwtype", label:"作业类型", type:"select", options:["基础巩固","阅读理解","文言文","写作","名著阅读"], card:true },
      { key:"cls", label:"班级", type:"text", ph:"初二(3)班", card:true },
      { key:"due", label:"截止日期", type:"date", card:true },
      { key:"minutes", label:"预计时长", type:"number", ph:"20", card:true, suffix:"分钟" },
      { key:"status", label:"状态", type:"select", options:["待布置","已布置","批改中","已完成"], card:true },
      { key:"note", label:"作业说明", type:"textarea", full:true, body:true },
    ],
  },
  composition: {
    key:"composition", name:"作文与批改", actionLabel:"作文", icon:"pen", color:"var(--module-4)",
    desc:"学生作文 · 评分 · 评语", titleLabel:"作文题目", unitName:"篇",
    fields:[
      { key:"student", label:"学生姓名", type:"text", ph:"张小雨", card:true },
      { key:"genre", label:"文体", type:"select", options:["记叙文","议论文","说明文","散文"], card:true },
      { key:"score", label:"得分（满分 50）", type:"number", ph:"44", card:true, suffix:"分" },
      { key:"status", label:"状态", type:"select", options:["待批改","批改中","已批改"], card:true },
      { key:"comment", label:"批改评语", type:"textarea", full:true, body:true },
    ],
  },
  question: {
    key:"question", name:"编题中心", actionLabel:"题目", icon:"sparkles", color:"var(--module-5)",
    desc:"题库 · 题型 · 难度 · 知识点", titleLabel:"题目名称", unitName:"道",
    fields:[
      { key:"qtype", label:"题型", type:"select", options:["选择题","填空题","文言翻译","现代文阅读","综合性学习","作文"], card:true },
      { key:"point", label:"知识点", type:"text", ph:"修辞手法", card:true },
      { key:"diff", label:"难度", type:"select", options:["易","中","难"], card:true },
      { key:"source", label:"来源", type:"text", ph:"原创 / 校本作业", card:true },
      { key:"stem", label:"题干", type:"textarea", full:true, body:true },
      { key:"answer", label:"参考答案 / 评分要点", type:"textarea", full:true },
    ],
  },
  reading: {
    key:"reading", name:"现代文阅读", actionLabel:"阅读篇目", icon:"book-open", color:"var(--module-2)",
    desc:"篇目 · 体裁 · 训练重点 · 正确率", titleLabel:"篇目", unitName:"篇",
    fields:[
      { key:"author", label:"作者", type:"text", ph:"鲁迅", card:true },
      { key:"genre", label:"体裁", type:"select", options:["记叙文","说明文","议论文","散文","小说"], card:true },
      { key:"focus", label:"训练重点", type:"text", ph:"景物描写与情感", card:true },
      { key:"count", label:"题量", type:"number", ph:"4", card:true, suffix:"题" },
      { key:"rate", label:"班级正确率", type:"number", ph:"85", card:true, suffix:"%" },
      { key:"status", label:"状态", type:"select", options:["未使用","已使用","已讲评"], card:true },
    ],
  },
  classics: {
    key:"classics", name:"名著导读", actionLabel:"名著", icon:"library", color:"var(--module-3)",
    desc:"整本书阅读 · 周期 · 进度 · 活动", titleLabel:"名著", unitName:"本",
    fields:[
      { key:"author", label:"作者", type:"text", ph:"鲁迅", card:true },
      { key:"cycle", label:"阅读周期", type:"text", ph:"第 9-12 周", card:true },
      { key:"progress", label:"阅读进度", type:"number", ph:"60", card:true, suffix:"%" },
      { key:"status", label:"状态", type:"select", options:["未开始","进行中","已完成"], card:true },
      { key:"activity", label:"导读活动", type:"textarea", full:true, body:true },
    ],
  },
  evaluation: {
    key:"evaluation", name:"学生评价", actionLabel:"评价", icon:"user", color:"var(--module-5)",
    desc:"课堂表现 · 进步 · 关注名单", titleLabel:"评价标题", unitName:"条",
    fields:[
      { key:"student", label:"学生姓名", type:"text", ph:"张小雨", card:true },
      { key:"type", label:"评价类型", type:"select", options:["课堂表现","作业完成","进步之星","需要关注"], card:true },
      { key:"date", label:"日期", type:"date", card:true },
      { key:"content", label:"评价内容", type:"textarea", full:true, body:true },
    ],
  },
};

/* 导航分组 */
const NAV = [
  { group:"总览", items:[ ["home","首页总工作台","home"], ["prep","备课中心","book"] ] },
  { group:"教学资源", items:[ ["resources","资源库","folder"], ["textbook","教材目录","book-open"] ] },
  { group:"备课与教学", items:[ ["design","备课与教学设计","filetext"], ["courseware","课件制作与课堂活动","layout"], ["homework","作业管理","clipboard"] ] },
  { group:"写作与命题", items:[ ["composition","作文与批改","pen"], ["question","编题中心","sparkles"], ["papers","组卷中心","layers"] ] },
  { group:"阅读教学", items:[ ["reading","现代文阅读","book-open"], ["classics","名著导读","library"] ] },
  { group:"学情与成绩", items:[ ["analytics","学情分析与学生评价","chart"], ["scores","考试成绩录入","table"] ] },
  { group:"班级与成长", items:[ ["classes","班级与学生档案","graduation"], ["records","阅读与写作记录","archive"] ] },
  { group:"智能与工具", items:[ ["ai","AI 助手","chat"], ["trash","回收站","trash"] ] },
];

const QUOTES = [
  "教育不是注满一桶水，而是点燃一把火。",
  "语文的外延，就是生活的外延。",
  "把每一篇课文，讲成一次与作者的对话。",
  "慢一点，让文字在心里多停留一会儿。",
  "读得深，才写得出；想得清，才说得明。",
  "好课的标准，是学生眼里有光。",
  "教学相长，今天也和学生一起成长。",
];
