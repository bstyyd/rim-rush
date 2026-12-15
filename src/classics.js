// Portrait order follows the supplied 1970+ guide, excluding returning stars.
// Historical uniforms and physical profiles are representative game designs.
// Keep selection ids stable across rooms, replays and saved training lineups.
(()=>{
 'use strict';
 const kits={};
 for(const row of `森林狼 WOLVES 132b4c 74cf37
马刺 SPURS 181820 ccd1d5
开拓者 BLAZERS 171821 ee393e
独行侠 DALLAS 125aca 94ddff
雷霆 THUNDER 1677df ff7820
鹈鹕 PELICANS 101d38 d9ae66
步行者 PACERS ffca23 132345
黄蜂 HORNETS 058997 382472
魔术 MAGIC 1265ba 18172d
猛龙 RAPTORS b81334 151526
活塞 PISTONS 1752ac e82c47
老鹰 HAWKS d82034 ffc742
76人 PHILA 145ebe ef3747
火箭 ROCKETS c51a36 e3c5bc
凯尔特人 CELTICS 057349 e9e7d8
勇士 WARRIORS 183c99 ffd53b
热火 MIAMI 191821 b41838
灰熊 GRIZZLIES 182945 7da4cf
太阳 SUNS 43237d ff8626
尼克斯 NEW_YORK 144aa7 ff7618
骑士 CAVS 811640 ffbe3e
快船 CLIPPERS d71e37 234298
奇才 WIZARDS cb1836 122344
国王 KINGS 562d89 bfc4cc
爵士 JAZZ 481d74 4eb8bf
掘金 DENVER 1f4379 ffc635
湖人 LAKERS ffc02b 4b217b
篮网 NETS 1a3054 c52440
公牛 BULLS c71936 191822
雄鹿 BUCKS 09462f f3e7bc
超音速 SONICS 007548 f9d336
勇敢者 BUFFALO 1278c9 131628`.split('\n')){
  const [team,label,b,t]=row.split(' ');
  kits[team]=[label.replace('_',' '),'#'+b,'#'+t]
 }
 // Main specialties, their on-court effects and prime rating gains.
 const skills={
  远:['超远狙击','站定拉远射程，靠近弧线出手仍更稳。','three handle'],
  射:['快速起手','接球定点投篮加快，空位出手更稳。','three mid'],
  步:['脚步大师','变向或后撤后出手，减轻贴身干扰。','handle mid'],
  中:['中投大师','中距离起跳点更高，降低投篮干扰。','mid finish'],
  控:['控场核心','连续变向更省力，护球更稳。','handle steal'],
  速:['闪电突破','加快第一步，减少冲刺消耗。','pace finish'],
  力:['强力推进','增加背身推进力量，近筐强起更稳。','dunk interior'],
  飞:['空中作业','提高近筐起跳范围，强化空中终结。','dunk finish'],
  柱:['低位脚步','背打转身更省力，背身投篮更稳。','finish mid'],
  塔:['篮下屏障','提升护筐高度和篮下干扰。','block interior'],
  防:['贴身锁防','提升外线跟防和切球，减少追防消耗。','perimeter steal'],
  板:['二次起跳','提升篮板控制，摘下前场板加快再起。','board interior']
 };
 // Named tendencies supplement the general archetype. The base and the
 // prime edition share a source id, including in a mirror match.
 const extras={
  40:['长臂遮天','举手时能在更远处干扰跳投。'],
  44:['重心压制','背打时更容易挤出起跳空间。'],
  56:['利拉德时间','末段比分接近时，定点超远更稳。'],
  60:['面框假动作','背身翻身投篮能减轻干扰。'],
  62:['空中换手','突入近筐时拉杆的干扰降低。'],
  66:['小个高抛','抛投弧度更高，近筐更稳。'],
  71:['禁区屏障','在篮下保持盯防，扩大干扰范围。'],
  85:['三威胁','站稳后中距离假晃更容易出手。'],
  86:['魔兽二跳','争抢前场板时有额外的卡位优势。'],
  88:['跑车抛射','冲刺切入后增加抛投高度。'],
  93:['虚晃护球','变向后短暂护住球。'],
  105:['后场铁闸','按住盯防，横移跟人更快。'],
  107:['手套封锁','按住盯防，横移跟人更快。'],
  108:['篮下铁壁','卡位争板更强，前场板额外回气。'],
  112:['摇指禁区','封盖成功后额外积攒热手。'],
  123:['海军快攻','摘板后短暂提速。'],
  127:['篮板推进','前场板额外回气，防守板后加速。'],
  130:['米勒时刻','关键回合接球起手更快。'],
  135:['胯下双变','变向后短暂护住球。'],
  141:['二次进攻','卡位争板更强，前场板额外回气。'],
  142:['指尖挑篮','挑篮抬高弧线，减少近筐干扰。']
 };
 const heatTips={
  远:'超远射程再延长，招牌投篮的绿区更宽。',射:'接球快投再提速，空位三分容错提高。',
  步:'后撤和变向后的投篮更抗干扰。',中:'中投抗干扰增强，招牌起跳点升高。',
  控:'变向消耗进一步降低，运球更难被切掉。',速:'加快第一步，冲刺省力。',
  力:'提高近筐扣篮稳定性，背身体力消耗降低。',飞:'扩大近筐起跳范围，空中终结更稳。',
  柱:'背打转身更省力，背身出手更稳。',塔:'提高起跳点，站定护筐的干扰范围扩大。',
  防:'扩大干扰范围，追防更省力。',板:'增强篮板控制，抢到篮板额外回气。'
 };
 const roles={卫:'后卫',锋:'前锋',内:'内线'};
 const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
 const add=p=>Cards.push(Object.freeze({...p,id:Cards.length,profile:Object.freeze(p)}));
 // short full team number cm kg palette position attack defense 3PT mid dunk speed specialty move name
 const data=`爱德华兹 安东尼·爱德华兹 森林狼 5 193 102 4 卫 32 27 86 87 98 94 飞 天际重锤 ANTHONY EDWARDS
文班亚马 维克托·文班亚马 马刺 1 224 107 2 内 18 6 81 90 94 79 塔 极点干拔 VICTOR WEMBANYAMA
杨瀚森 - 开拓者 16 216 115 0 内 14 25 63 78 84 64 柱 青岛天勾 YANG HANSEN
弗拉格 库珀·弗拉格 独行侠 32 206 93 0 锋 22 0 80 86 91 89 防 全场奔袭 COOPER FLAGG
霍姆格伦 切特·霍姆格伦 雷霆 7 216 94 0 内 21 36 86 85 89 78 塔 弧顶高炮 CHET HOLMGREN
锡安 锡安·威廉森 鹈鹕 1 198 129 4 锋 15 32 66 76 99 88 力 低位爆破 ZION WILLIAMSON
哈利伯顿 泰瑞斯·哈利伯顿 步行者 0 196 84 1 卫 2 20 93 87 72 92 射 快拍点射 TYRESE HALIBURTON
三球 拉梅洛·鲍尔 黄蜂 1 201 82 1 卫 38 20 88 82 82 90 控 蜂鸣侧撤 LAMELO BALL
班凯罗 保罗·班凯罗 魔术 5 208 113 2 锋 8 8 78 89 91 83 柱 沉肩后撤 PAOLO BANCHERO
杰伦·威 杰伦·威廉姆斯 雷霆 8 196 96 3 锋 5 22 84 90 89 91 防 雷霆绕步 JALEN WILLIAMS
巴恩斯 斯科蒂·巴恩斯 猛龙 4 203 108 3 锋 20 36 73 82 92 86 防 转身小勾 SCOTTIE BARNES
坎宁安 凯德·坎宁安 活塞 2 198 100 1 卫 30 4 82 92 80 85 控 错步急停 CADE CUNNINGHAM
杜伦 杰伦·杜伦 活塞 0 208 113 4 内 23 37 40 69 97 81 板 弹簧补扣 JALEN DUREN
杰伦·约 杰伦·约翰逊 老鹰 1 206 99 2 锋 27 4 78 84 96 90 飞 鹰翼风车 JALEN JOHNSON
马克西 泰瑞斯·马克西 76人 0 188 91 3 卫 31 16 91 88 81 99 速 极速拉杆 TYRESE MAXEY
申京 阿尔佩伦·申京 火箭 28 211 110 0 内 24 37 70 90 85 76 柱 低位旋舞 ALPEREN ŞENGÜN
阿夫迪亚 德尼·阿夫迪亚 开拓者 8 206 109 0 锋 0 8 81 83 90 87 力 推土快攻 DENI AVDIJA
利拉德 达米安·利拉德 开拓者 0 188 88 3 卫 13 28 97 93 84 93 远 读秒超远 DAMIAN LILLARD
塔图姆 杰森·塔图姆 凯尔特人 0 203 95 1 锋 4 22 90 91 90 88 步 侧步决胜 JAYSON TATUM
布朗 杰伦·布朗 凯尔特人 7 198 101 4 锋 32 35 85 90 97 92 飞 绿军重锤 JAYLEN BROWN
格林 德雷蒙德·格林 勇士 23 198 104 4 内 20 35 74 76 79 81 防 轴心勾手 DRAYMOND GREEN
恩比德 乔尔·恩比德 76人 21 213 127 4 内 3 15 82 97 95 74 柱 大帝翻身 JOEL EMBIID
巴特勒 吉米·巴特勒 热火 22 201 104 3 锋 35 35 76 94 89 88 防 强硬底线 JIMMY BUTLER
莫兰特 贾·莫兰特 灰熊 12 188 79 3 卫 31 31 76 87 99 99 飞 悬空换手 JA MORANT
布克 德文·布克 太阳 1 198 93 1 卫 1 2 90 98 79 88 中 转身后仰 DEVIN BOOKER
布伦森 杰伦·布伦森 尼克斯 11 188 86 2 卫 5 30 88 96 50 90 步 假停小抛 JALEN BRUNSON
米切尔 多诺万·米切尔 骑士 45 191 98 4 卫 17 16 90 91 97 95 飞 蜘蛛干拔 DONOVAN MITCHELL
特雷·杨 - 老鹰 11 185 74 1 卫 28 13 93 89 32 94 远 抛射变奏 TRAE YOUNG
格里芬 布雷克·格里芬 快船 32 206 113 0 内 27 8 74 87 99 88 飞 暴力风车 BLAKE GRIFFIN
周琦 - 火箭 9 216 96 0 内 6 6 71 75 86 74 塔 长臂空接 ZHOU QI
沃尔 约翰·沃尔 奇才 2 193 95 3 卫 29 29 75 84 93 99 速 疾风迷踪 JOHN WALL
考辛斯 德马库斯·考辛斯 国王 15 208 122 2 内 15 3 83 89 94 74 力 野兽背打 DEMARCUS COUSINS
戈贝尔 鲁迪·戈贝尔 爵士 27 216 117 2 内 6 25 30 60 96 72 塔 铁塔空接 RUDY GOBERT
阿德巴约 巴姆·阿德巴约 热火 13 206 116 4 内 9 3 67 86 95 85 防 换防重扣 BAM ADEBAYO
小萨 多曼塔斯·萨博尼斯 国王 10 208 109 0 内 20 37 77 85 88 81 板 左手勾射 DOMANTAS SABONIS
福克斯 达龙·福克斯 国王 5 191 84 3 卫 30 16 78 93 89 99 速 极速急停 DE'AARON FOX
英格拉姆 布兰登·英格拉姆 鹈鹕 14 203 86 2 锋 18 18 84 95 85 86 中 长臂拔起 BRANDON INGRAM
穆雷 贾马尔·穆雷 掘金 27 193 98 2 卫 38 28 90 94 80 88 步 高原后撤 JAMAL MURRAY
鲍威尔 诺曼·鲍威尔 快船 24 193 98 3 卫 2 2 91 87 90 89 射 定点狙击 NORMAN POWELL
西亚卡姆 帕斯卡尔·西亚卡姆 猛龙 43 203 111 4 锋 24 4 78 88 91 90 步 陀螺转身 PASCAL SIAKAM
唐斯 卡尔-安东尼·唐斯 森林狼 32 213 112 2 内 21 3 94 89 92 77 射 狼王高炮 KARL-ANTHONY TOWNS
西蒙斯 本·西蒙斯 76人 25 208 109 1 锋 22 22 32 60 94 94 防 跨场滑扣 BEN SIMMONS
杰克逊 小贾伦·杰克逊 灰熊 13 208 110 4 内 9 6 81 85 93 81 塔 灰熊爆扣 JAREN JACKSON
比尔 布拉德利·比尔 奇才 3 193 94 2 卫 4 2 89 93 83 89 步 横移拔枪 BRADLEY BEAL
威金斯 安德鲁·威金斯 勇士 22 201 89 4 锋 22 0 84 86 97 92 飞 枫叶滑翔 ANDREW WIGGINS
怀特 德里克·怀特 凯尔特人 9 193 86 1 卫 2 29 89 84 74 88 防 绿光速射 DERRICK WHITE
安东尼 卡梅隆·安东尼 尼克斯 7 201 108 2 锋 8 8 90 98 88 85 中 试探步跳投 CARMELO ANTHONY
霍华德 德怀特·霍华德 魔术 12 208 120 4 内 15 6 31 63 99 81 塔 魔兽强起 DWIGHT HOWARD
大加 保罗·加索尔 湖人 16 213 113 0 内 14 25 73 92 86 74 柱 柔手勾射 PAU GASOL
帕克 托尼·帕克 马刺 9 188 84 1 卫 28 28 78 92 42 98 速 跑车抛投 TONY PARKER
吉诺比利 马努·吉诺比利 马刺 20 198 93 0 卫 29 20 89 90 86 92 步 妖刀蛇步 MANU GINOBILI
波什 克里斯·波什 热火 1 211 107 3 内 3 26 84 94 92 83 中 左手直臂 CHRIS BOSH
小斯 阿玛雷·斯塔德迈尔 太阳 1 208 111 3 内 36 9 61 89 99 90 飞 炎阳劈扣 AMAR'E STOUDEMIRE
阿里纳斯 吉尔伯特·阿里纳斯 奇才 0 193 98 3 卫 13 33 93 91 82 93 远 零号绝杀 GILBERT ARENAS
隆多 拉简·隆多 凯尔特人 9 185 82 4 卫 34 20 66 80 71 93 控 虚传换手 RAJON RONDO
易建联 - 篮网 9 211 113 0 内 3 26 78 87 92 80 中 迎框翻投 YI JIANLIAN
王治郅 - 独行侠 16 214 115 0 内 26 3 86 88 79 71 步 单脚后仰 WANG ZHIZHI
巴特尔 蒙克·巴特尔 掘金 5 211 131 0 内 15 8 61 78 85 62 力 铁壁背身 MENGKE BATEER
孙悦 - 湖人 9 205 93 0 卫 22 29 74 79 84 87 防 长驱滑翔 SUN YUE
小加 马克·加索尔 灰熊 33 211 116 0 内 25 25 81 89 79 68 防 灰熊擦板 MARC GASOL
乐福 凯文·乐福 森林狼 42 203 114 0 内 21 37 92 87 82 73 板 弧顶定射 KEVIN LOVE
伊戈达拉 安德烈·伊戈达拉 勇士 9 198 98 4 锋 22 35 79 84 96 91 防 反击滑扣 ANDRE IGUODALA
德罗赞 德马尔·德罗赞 猛龙 10 198 100 3 卫 12 17 68 99 95 90 中 北境滞空 DEMAR DEROZAN
洛瑞 凯尔·洛瑞 猛龙 7 183 89 3 卫 19 19 88 87 48 87 控 小钢炮撤步 KYLE LOWRY
诺阿 乔金·诺阿 公牛 13 211 105 1 内 23 37 35 69 88 80 板 拼抢补扣 JOAKIM NOAH
霍福德 艾尔·霍福德 凯尔特人 42 206 109 2 内 21 3 87 87 85 75 防 高位炮台 AL HORFORD
霍勒迪 朱·霍勒迪 雄鹿 21 193 93 4 卫 30 35 86 88 81 89 防 急停错位 JRUE HOLIDAY
基德 贾森·基德 篮网 5 193 95 1 卫 28 20 84 82 75 92 控 快攻挑射 JASON KIDD
佩顿 加里·佩顿 超音速 20 193 82 3 卫 8 30 79 90 78 92 防 手套沉肩 GARY PAYTON
大本 本·华莱士 活塞 3 206 109 4 内 23 9 22 52 95 81 板 禁区再起 BEN WALLACE
比卢普斯 昌西·比卢普斯 活塞 1 191 92 3 卫 38 30 92 88 69 84 步 关键后撤 CHAUNCEY BILLUPS
便士 安芬尼·哈达威 魔术 1 201 98 3 卫 34 4 82 91 94 93 控 魔术换手 ANFERNEE HARDAWAY
希尔 格兰特·希尔 活塞 33 203 102 2 锋 29 22 74 91 94 95 速 一步过人 GRANT HILL
穆托姆博 迪肯贝·穆托姆博 掘金 55 218 111 4 内 14 25 25 66 92 67 塔 禁区勾手 DIKEMBE MUTOMBO
莫宁 阿朗佐·莫宁 热火 33 208 118 3 内 9 9 43 81 96 79 塔 铁汉重扣 ALONZO MOURNING
韦伯 克里斯·韦伯 国王 4 208 111 3 内 24 37 70 92 95 84 柱 低位假转 CHRIS WEBBER
拉希德 拉希德·华莱士 活塞 36 211 104 3 内 3 3 84 91 91 78 柱 直臂高射 RASHEED WALLACE
白巧克力 贾森·威廉姆斯 国王 55 185 86 0 卫 34 28 84 84 62 94 控 背后穿花 JASON WILLIAMS
弗朗西斯 史蒂夫·弗朗西斯 火箭 3 191 88 3 卫 31 31 82 90 98 95 飞 弗老大拉杆 STEVE FRANCIS
老萨 阿维达斯·萨博尼斯 开拓者 11 221 132 0 内 37 37 83 92 89 68 柱 高塔单脚 ARVYDAS SABONIS
库科奇 托尼·库科奇 公牛 7 208 87 0 锋 21 26 88 88 78 83 射 左翼投射 TONI KUKOC
阿泰斯特 罗恩·阿泰斯特 步行者 23 201 118 3 锋 0 35 82 83 88 85 防 强硬开路 METTA WORLD PEACE
马布里 斯蒂芬·马布里 太阳 3 188 93 3 卫 16 16 83 91 86 94 速 纽约变向 STEPHON MARBURY
奥多姆 拉马尔·奥多姆 湖人 7 208 104 3 锋 20 37 77 85 88 85 板 左手挑勾 LAMAR ODOM
罗宾逊 大卫·罗宾逊 马刺 50 216 107 4 内 36 36 55 88 98 88 塔 海军劈扣 DAVID ROBINSON
尤因 帕特里克·尤因 尼克斯 33 213 109 4 内 3 9 50 94 94 76 中 大猩猩翻身 PATRICK EWING
马龙 卡尔·马龙 爵士 32 206 113 3 内 0 8 65 94 96 86 力 邮差冲撞 KARL MALONE
斯托克顿 约翰·斯托克顿 爵士 12 185 79 0 卫 30 20 89 93 37 88 控 拆解急停 JOHN STOCKTON
巴克利 查尔斯·巴克利 太阳 34 198 114 3 内 15 23 73 90 96 86 板 低位碾压 CHARLES BARKLEY
威尔金斯 多米尼克·威尔金斯 老鹰 21 203 104 3 锋 27 27 80 92 99 93 飞 人类风车 DOMINIQUE WILKINS
德雷克斯勒 克莱德·德雷克斯勒 开拓者 22 201 95 3 卫 22 4 82 90 98 94 飞 滑翔机 CLYDE DREXLER
米勒 雷吉·米勒 步行者 31 201 84 2 卫 2 7 99 94 75 88 射 米勒时刻 REGGIE MILLER
微笑刺客 伊赛亚·托马斯 活塞 11 185 82 3 卫 16 16 80 93 69 96 控 刺客穿插 ISIAH THOMAS
麦克海尔 凯文·麦克海尔 凯尔特人 32 208 95 0 内 24 9 69 91 91 73 柱 禁区千变 KEVIN MCHALE
沃西 詹姆斯·沃西 湖人 42 206 102 3 锋 0 4 69 90 97 91 速 快攻终点 JAMES WORTHY
坎普 肖恩·坎普 超音速 40 208 104 3 内 27 6 58 85 99 91 飞 雨人风车 SHAWN KEMP
蒂姆·哈 蒂姆·哈达威 勇士 10 183 79 3 卫 16 16 88 91 65 94 控 杀手变向 TIM HARDAWAY
杜马斯 乔·杜马斯 活塞 4 191 86 3 卫 35 30 89 92 72 89 防 底线拔起 JOE DUMARS
彼得洛维奇 德拉岑·彼得洛维奇 篮网 3 196 88 0 卫 2 7 97 95 66 90 射 欧洲闪击 DRAZEN PETROVIC
穆林 克里斯·穆林 勇士 17 201 91 0 锋 7 20 96 96 68 83 射 左手漂移 CHRIS MULLIN
里奇蒙德 米奇·里奇蒙德 国王 2 196 98 3 卫 8 8 92 92 88 85 中 岩石后撤 MITCH RICHMOND
J博士 朱利叶斯·欧文 76人 6 201 95 3 锋 12 27 70 89 99 94 飞 博士滞空 JULIUS ERVING
摩西 摩西·马龙 76人 2 208 118 4 内 23 37 33 84 94 77 板 三连起跳 MOSES MALONE
格文 乔治·格文 马刺 44 201 84 3 卫 5 17 76 97 87 90 步 冰人挑篮 GEORGE GERVIN
马拉维奇 皮特·马拉维奇 爵士 7 196 89 0 卫 34 28 90 96 77 91 控 魔幻变向 PETE MARAVICH
沃顿 比尔·沃顿 开拓者 32 211 95 0 内 25 25 58 86 91 78 塔 斜角打板 BILL WALTON
帕里什 罗伯特·帕里什 凯尔特人 00 216 104 4 内 14 3 42 85 93 72 板 酋长勾射 ROBERT PARISH
阿奇博尔德 内特·阿奇博尔德 国王 1 185 68 3 卫 28 16 77 92 53 99 速 小精灵抛射 NATE ARCHIBALD
考恩斯 戴夫·考恩斯 凯尔特人 18 206 104 0 内 9 37 63 90 90 86 板 绿军重扣 DAVE COWENS
麦卡杜 鲍勃·麦卡杜 勇敢者 11 206 95 3 内 18 9 71 97 91 84 中 中距离高炮 BOB MCADOO
西克马 杰克·西克马 超音速 43 211 104 0 内 3 37 83 93 81 72 柱 西克马转身 JACK SIKMA
英格利什 亚历克斯·英格利什 掘金 2 201 86 3 锋 17 17 70 98 85 87 中 跑动干拔 ALEX ENGLISH
丹特利 阿德里安·丹特利 爵士 4 196 94 3 锋 8 8 66 96 84 82 柱 低位假晃 ADRIAN DANTLEY
伯纳德 伯纳德·金 尼克斯 30 201 93 3 锋 1 4 67 98 91 90 中 瞬发后仰 BERNARD KING
蒙克利夫 西德尼·蒙克利夫 雄鹿 4 193 86 3 卫 29 35 74 88 88 92 防 双向蛇步 SIDNEY MONCRIEF
丹尼斯 丹尼斯·约翰逊 凯尔特人 3 193 84 2 卫 30 22 71 90 80 88 防 关键急停 DENNIS JOHNSON`;
 for(const row of data.split('\n')){
  const [name,full,team,no,cm,kg,skin,position,atk,def,three,mid,dunk,pace,trait,label,...latin]=row.split(' ');
  const a=Players[atk],d=Players[def],source=Cards.length;
  const [passive,tip]=extras[source]||skills[trait],jersey=kits[team];
  const big=position==='内',guard=position==='卫',power=trait==='力',tall=trait==='塔';
  const block=clamp(Math.round(d.block*.60+(cm-155)*.57+(tall?10:0)),32,99);
  const board=clamp(Math.round(d.board*.51+(cm-146)*.55+(kg-85)*.18+(trait==='板'?14:0)),38,99);
  const perimeter=clamp(Math.round(d.perimeter*.69+pace*.31+(trait==='防'?6:0)-(big?7:0)),40,99);
  const interior=clamp(Math.round(d.interior*.6+block*.22+board*.18+(tall||power?7:0)),33,99);
  const arm=clamp(1+(cm-198)*.0011+(block-75)*.0007+(tall?.035:0),.95,1.11);
  const build=clamp(Math.sqrt(kg/100)*198/cm+(power?.065:0),.88,1.2);
  const finish=clamp(Math.round(a.finish*.52+mid*.28+dunk*.20+(power||trait==='飞'?5:0)),60,99);
  const handle=clamp(Math.round(.54*a.handle+.3*pace+.16*mid+(guard?3:big?-7:0)),46,99);
  const steal=clamp(Math.round(d.steal*.73+perimeter*.27),35,98);
  const release=clamp(Math.round(a.release+(cm-198)/16-(trait==='射'?2:0)),25,45);
  const color=jersey[1]==='#ffc02b'||jersey[1]==='#ffca23'?jersey[1]:['#181820','#151526','#191822','#18172d','#131628','#132345','#122344','#234298','#382472'].includes(jersey[2])?'#84ceff':jersey[2];
  const off={...a.off,label},defense={...d.def,label:({1:'迎面切球',9:'高点封盖',14:'高塔封网',15:'沉身护筐',24:'反手封盖'})[def]||d.def.label};
  add({...a,source,name,full:full==='-'?name:full,title:name,team,no,en:latin.join(' '),color,
   position,role:roles[position]+' · '+passive,jersey,skin:+skin,left:false,cm:+cm,kg:+kg,height:cm/198,build,arms:arm,
   stride:clamp(.99+(cm-198)/445,.939,1.069),three:+three,mid:+mid,dunk:+dunk,pace:+pace,
   block,board,interior,perimeter,handle,finish,steal,release,passive,tip,trait,off,def:defense,
   heat:{label:name+'时刻',description:heatTips[trait],bonus:a.heat.bonus}})
 }
 // The second move is earned by completing a crossover or post spin.
 // Each row describes a motion, practice spot and regular-edition player ids.
 const chainMoves=[
  ['curl3','绕掩速射',0,'切向中路，反跑横移后快速起手。',[2,7,45,77,84,130,137,138]],
  ['snap3','急停撤步',0,'先压一步，急停再拉回弧线外。',[13,19,56,66,92,109]],
  ['sway3','虚晃横撤',0,'虚晃后向两侧撤步，避开正面封投。',[4,21,38,46,57,76,82,99,119]],
  ['pivotFade','转身沉肩',1,'背转身骗跳，向后漂移投篮。',[1,8,12,35,47,61,63,85,101,139,152]],
  ['tower','弧顶拔起',1,'长步侧跨，高举球从头顶出手。',[17,26,40,43,75,79,90,94,95,115,148,150]],
  ['stutter','急停双变',1,'低运球连续换向后定住中投。',[16,30,50,64,88,93,105,107,117,121,126,131,135,136]],
  ['window','侧翼擦板',1,'斜切到篮板侧面，借板避开封盖。',[3,9,18,25,49,59,72,87,98,104,114,124,144,149]],
  ['wrongfoot','反脚挑射',1,'反脚起跳，提前抛出高弧线。',[5,20,28,33,37,53,74,89,102,106,116,142,143,146,154]],
  ['switch','空中换边',1,'欧洲步跨过防守，空中换手终结。',[29,31,34,48,62,65,69,97,110,111,140,153]],
  ['anchorHook','底线勾射',1,'绕向底线，用身体护住球再勾手。',[14,41,54,68,71,73,112,118,132,145]],
  ['upUnder','跨步假转',1,'先晃一侧，反向绕过防守挑篮。',[24,60,70,78,103,122,151]],
  ['reverseCut','折返背扣',1,'绕过篮框，反手扣进另一侧。',[0,6,22,32,36,42,55,58,67,80,83,100,123,133]],
  ['wheel','滞空抡扣',1,'弧形切入，腾空抡球扣向篮筐。',[27,39,91,128,129,134]],
  ['powerRoll','转身重扣',1,'转身切入篮下，双手砸筐。',[15,23,44,51,52,81,86,96,108,113,120,125,127,141,147]],
 ];
 const titles={
  0:'暗影背扣',1:'曼巴转身',2:'绕切闪投',6:'长臂反扣',7:'底线绕射',12:'空中后仰',13:'急停回拉',
  14:'底线天勾',15:'鲨鱼翻江',16:'双变急停',17:'横步干拔',18:'长步打板',19:'回拉三分',21:'虚晃外撤',
  23:'转身砸筐',24:'虚晃反挑',25:'斜切打板',27:'空中抡扣',28:'错步高抛',29:'闪电换手',30:'双变中投',
  31:'折叠换手',32:'雷霆背扣',34:'反向拉杆',35:'沉肩后仰',36:'跨步背扣',37:'反脚高抛',38:'虚晃横撤',
  40:'长臂侧拔',41:'低位天勾',44:'沉肩重扣',53:'抛射变速',56:'读秒回拉',60:'大帝假转',62:'凌空换手',
  66:'错步抛投',67:'空城反扣',68:'长臂勾手',85:'试探后仰',86:'魔兽转扣',89:'妖刀反挑',
  94:'侧步高射',95:'横移拔起',96:'铁壁强起',108:'铁塔重扣',127:'转身压扣',130:'绕切秒投',
  134:'暴雨抡扣',140:'博士换手',141:'强起双扣',142:'指尖抛射'
 };
 function chain(id){
  const [style,label,spot,description]=chainMoves.find(row=>row[4].includes(id));
  return Object.freeze({style,label:titles[id]||label,spot,description})
 }
 for(const id of [10,11])Cards[id]=Object.freeze({...Cards[id],chain:chain(id-10)});
 // James and Bryant already have dedicated mask editions at slots 10 and 11.
 const original='力中射柱防步塔射中板力中飞远柱力控中中步控射防板柱塔中飞控速防速飞速控防力柱步';
 for(const card of Cards.slice(2)){
  if(card.mask)continue;
  const base=card.profile||card,trait=base.trait||original[card.id];
  const keys=skills[trait][2],[passive,tip]=extras[card.id]||skills[trait];
  const prime={...base,source:card.id,title:base.name+' · 觉醒',prime:true,trait,chain:chain(card.id),
   passive:'巅峰 · '+passive,tip,
   off:{...base.off,cd:Math.max(3,base.off.cd-1)},color:'#ffd15b'};
  for(const key of keys.split(' '))prime[key]=Math.min(100,base[key]+3);
  add(prime)
 }
 Object.freeze(Cards)
})();
