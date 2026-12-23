// 每座城共用一片城内战场，来路从下方接入。空格表示不可通行的林崖或场外区域。
// 地标坐标以各自外场 rows 的左上角为原点，不含城内高度。
export const southFronts = {
  襄阳: {
    name:'汉津重镇',
    court:[
      ' ############# ',
      '##....g......##',
      '#..V......KK..#',
      '#.g...#C#..K.g#',
      '#.....#.#.ggg.#',
      '#..##.....##..#',
      '#..g...KK..g..#',
      '#.............#',
      '###++#######+##',
      'gg.....g.....gg'
    ],
    roads:{
      宛城: {
        name:'樊堤横渡', barrier: '密林',
        avenues: [[3, 0, 4], [3, 7, 2]],
        tactic:'西桥与正门都可并排冲锋，先占村再过桥。沙嘴营护着东边窄桥，能牵制另一翼。',
        rows:[
          ' F...g...gg... ',
          ' F.....K....g. ',
          'gg...gggg..g..g',
          '~g...g~~~~~g..g',
          '~~~bb~~~~~~~b~~',
          '~~~bb~~~~~~~b~~',
          '~~~bb~~~ggg~b~~',
          'gg...~gggg..KKg',
          'F....ggg...KKgF',
          'FgVVV....gg.F F',
          '  .V.g..gg..FF ',
          ' g...gg Fgg.gg ',
          ' g...gF..gg..g ',
          ' g..gg...g...g ',
          ' gg.........g  ',
          ' gggg.ggg..gg  '
        ],
        routes:[['樊堤桥',3,5], ['沙嘴营',12,7]]
      },
      江夏: {
        name:'鱼梁洲汊', barrier: '密林',
        tactic:'南汊窄桥只能单列登洲，鱼梁营能挡住洲脊。北汊双桥可并进，水军还可沿右汊直扑桥北。',
        rows:[
          ' g.VVg...gg...g',
          ' .F..gg.gggg.. ',
          'FF.gg~~.gg..ggg',
          'gg~~~~~~~~~bb~~',
          '~~~~~~~~~~~bb~~',
          '~~~gggKKK...gg~',
          '~gg....K.ggggg~',
          'gggg.. ggg~~~~~',
          '~~~~b~~~~~~~~~~',
          '~~~~b~~~~~~ff~~',
          'gggg..ggg~~gggg',
          ' ..g...VVgg...g',
          ' g..gggVV...g. ',
          ' g........g..g ',
          '  gg..g......g ',
          '  gggg...gggg  '
        ],
        routes:[['鱼梁营',7,5], ['上汊桥',11,4]]
      },
      长沙: {
        name:'岘山夹道', barrier: '绝壁',
        avenues: [[11, 5, 3]],
        tactic:'岘山把两翼分到不同城门。东路在谷口村并队后直奔山营，西路沿山腰绕到双道正门。',
        rows:[
          ' g...gF g..F.g ',
          'Fg.FgMF g..F.gg',
          'gVV.FMM g...gKF',
          'gV...MMFgF..FK ',
          ' g.F.gMMgFF..gg',
          ' Mg..g MMg...gF',
          ' MMg..gM FF..g ',
          '  MFg..gMFg..g ',
          '  MMg..gFg.VVg ',
          '   MgF....VVgF ',
          '   FFg...gg..  ',
          '  Fg..ggg...ggg',
          '  gg...g...g.g ',
          '  gg......g..g ',
          '   gg...g..g.g ',
          '    ggggg....gg'
        ],
        routes:[['岘山腰',6,4], ['谷口村',11,8]]
      },
      武陵: {
        name:'檀溪绕垒', barrier: '密林',
        tactic:'两垒只留几处缺口。西翼出垒后能沿村口并排过桥，东翼可穿松林夺营，牵制偏门。',
        rows:[
          ' g....gg.g....g',
          ' g..gF F.ggg..g',
          ' ...ggF..gFg.. ',
          ' g.gg.g...gggF ',
          '~~bb~~~gggg.KKg',
          '~~bb~~~~gg..K.g',
          'g...Vg~~~g#.###',
          'g..VVVg~~g...gg',
          '#.#####~FgFg..g',
          'g...ggFF g..g  ',
          ' g..ggg..g.g   ',
          ' Fg.g...g.gg   ',
          'gg..gg..g..gg  ',
          ' ...g......    ',
          ' g....g...gg   ',
          ' gggg.ggggg    '
        ],
        routes:[['檀溪桥',2,4], ['松隘营',12,5]]
      }
    }
  },
  江夏: {
    name:'双港夏口',
    court:[
      '#############',
      '#.....KK....#',
      '#..g.#....V.#',
      '#..g.#.C..V.#',
      '#.~g.#....gg+',
      '#.~g...##..#.',
      '#.......gg.#.',
      '###+########.',
      'gg...gg......'
    ],
    roads:{
      庐江: {
        name:'沙湖长堤', barrier: '密林',
        tactic:'湖中长堤在营前收窄，适合前后接应。东边盐村顺岸延伸，骑兵可绕到东水门。',
        rows:[
          ' ...ggg.....g',
          'ggg..... F.. ',
          'g~g.KK.gF.gg ',
          '~~~.gg~~g.VVg',
          '~~~..~~~g.V.g',
          '~~~K.~~~~.Vg ',
          '~~~..~~~~.gg ',
          '~~g.g~~~g..g ',
          '~gg.g~~gg...g',
          'g ..ggg...g.g',
          ' Fg....gggg. ',
          ' Fg....g.F.. ',
          ' gg..g...g.. ',
          '  gg....g. .g',
          '  ggggg....gg'
        ],
        routes:[['长堤营',3,5], ['盐村',10,4]]
      },
      长沙: {
        name:'泊舟夹汀', barrier: '密林',
        avenues: [[3, 4, 5]],
        tactic:'系舟桥横跨河港，两队可以齐过。沿东西两岸各有一处村落，汇合后可争北岸长营。',
        rows:[
          ' g..g..g...gg',
          ' ..gKKKgg... ',
          'g. ggg~~gg.. ',
          '..Fgg~~~ggVgg',
          '..g..~~~gg..F',
          'gg...bbbg...F',
          ' g...bbbg.ggg',
          ' Fg..~~~g.g..',
          ' gg..~fg..K.g',
          ' gg.g~fg..K.g',
          'gg...gg..g...',
          'g.VV...gggg..',
          ' g.V.gg.... g',
          ' gg..g....gg ',
          ' gg.....ggg  '
        ],
        routes:[['系舟桥',6,5], ['北岸营',5,1]]
      },
      襄阳: {
        name:'汉口斜津', barrier: '密林',
        tactic:'西边桥营接双列汉口桥。东边斜滩通柳汀，水军可绕到村后，从侧面威胁东水门。',
        rows:[
          ' g...Fgg.... ',
          ' g... Fg.gggg',
          'F..g.gg.Vgg~~',
          ' g..g..VVV~~~',
          'gg...ggggff~~',
          'gg..g~~ff~~~~',
          '~~bb~~~~~~~~g',
          '~~bb~~~~ggggg',
          'gg..~gggg..g ',
          'gKK.gg... g  ',
          'ggK..gg..Fg  ',
          'gg.gFgg...g  ',
          ' ...F g...g  ',
          ' g..gg.g..g  ',
          ' gg.g...gg   '
        ],
        routes:[['汉口桥',2,6], ['柳汀',8,3]]
      }
    }
  },
  庐江: {
    name:'皖口联垒',
    court:[
      '  ############ ',
      ' ##V...g.....##',
      '##.VV.gKK..g..#',
      '#..g..###..g..#',
      '#.K........C..#',
      '#.K.##.......##',
      '#...##.FFgg...#',
      '#g.....g......#',
      '####+####++####',
      'gggg..g....gggg'
    ],
    roads:{
      建业: {
        name:'皖水争梁', barrier: '绝壁',
        avenues: [[9, 7, 4]],
        tactic:'皖水长桥对准双道大门。南岸小营只能前后接应，桥北大营可横向展开，西边另有一条穿村山路。',
        rows:[
          ' g.....g....Fgg',
          ' gFF..gg.K... g',
          ' FF..gggKKK.g. ',
          'g..g..~~~bb~~~~',
          '..VV.g~~~bb~~~~',
          ' ..Vgg~~~bb~~~~',
          ' M..gg~~~bb~~gg',
          ' Mg.ggggg....gF',
          '  M...ggg..FF g',
          '  gg...gg..ggg.',
          '   g.. FF..g.K.',
          '   g.gggF..g.K ',
          '  gg.....gg... ',
          '   ggg..g....gg',
          '     ggg....ggg'
        ],
        routes:[['槐里',3,4], ['皖水营',9,2]]
      },
      柴桑: {
        name:'雷池堑岸', barrier: '密林',
        avenues: [[11, 4, 5]],
        tactic:'雷池西堑窄口通大营，东堑双道关门连着村口。骑兵可从南岸小营出发，在池东宽道换位。',
        rows:[
          ' .. ..g.....gg ',
          ' g..KK...gg... ',
          ' g.gKKg.VVV.gg ',
          '###.######++###',
          'ggg.g~~gg.....g',
          '.g..g~~~~g...g ',
          'gg..~~~~~~~... ',
          'ggg.~~~~ggg... ',
          '  gggggg......g',
          '  F.gg.. ...ggg',
          '  g...g F...gF ',
          '  g..gg......g ',
          '  gg....g..K.gg',
          '   g..g....g.. ',
          '   gggg..ggg.. ',
          '    ggggg....gg'
        ],
        routes:[['雷池垒',4,2], ['东堑口',11,3]]
      },
      江夏: {
        name:'潜岭分兵', barrier: '绝壁',
        tactic:'潜岭把部队分到三条山道。西村和白石垒能控住两翼，中间窄道绕到潜山营后方。',
        rows:[
          ' ggg.....gggg  ',
          ' gg...gF..g gg ',
          ' ..KK.FFg.gFF g',
          'g..MM. g......g',
          '..g Mg..gMMg..g',
          'VV.gMM.gM Mg.Kg',
          '...gMM..MMg.KK ',
          'gg..gg..gg..g..',
          ' g....gg..gggg ',
          ' Fgg..g... FF  ',
          '  g..ggg.FFF   ',
          ' g..gg...gg    ',
          ' g..g..g.g     ',
          ' ..g......gg   ',
          ' g....ggg.g    ',
          'gggg...ggg     '
        ],
        routes:[['潜山营',3,2], ['白石垒',13,6]]
      }
    }
  },
  会稽: {
    name:'越台环郭',
    court:[
      '  #########  ',
      ' ##.g...g.## ',
      '##.....C...##',
      '#..gg...ggV.#',
      '#.F...#..VV.#',
      '#.F..###....#',
      '#g.K..#...g.#',
      '#..KK.......#',
      '###+#####+###',
      'gg...ggg...gg'
    ],
    roads:{
      柴桑: {
        name:'若耶竹径', barrier: '密林',
        avenues: [[7, 8, 2]],
        tactic:'若耶村沿水岸排成一列。左路竹径只能前后接应，右路过溪尾时能两队并进。',
        rows:[
          ' Mg...FFF..g ',
          ' Mg.F Fgg.Vgg',
          ' g..FFgg..V. ',
          ' g.Kggg.g.Vg ',
          ' Fg.g~g.gF..g',
          '  g.F~~gg ..g',
          '   .F~~~g..Fg',
          '   .F ~gg.gF ',
          '  g..gg...gg ',
          ' Fg.Fg.....g ',
          '  ggFg. F..g ',
          '   ggg..F.g  ',
          '  ggg..g..g  ',
          '  g...g...gg ',
          '  g....g..gg ',
          '  ....ggggg  '
        ],
        routes:[['竹坞',3,3], ['若耶村',10,2]]
      },
      建业: {
        name:'鉴湖石塘', barrier: '密林',
        avenues: [[9, 3, 7]],
        tactic:'沿湖石塘适合两骑并进，东端哨营守住塘头。西侧短桥只能单列，前后两座村落可轮换驻守。',
        rows:[
          ' g....g....gg',
          'gVVgg~~g.... ',
          'ggV.~~~~g... ',
          '~~b~~~~~~...g',
          '~~b~~~~~~..K.',
          'gg..g~~~~..Kg',
          'g ...gg~~...~',
          'gFg...g~~...~',
          'gg..gg~~~...~',
          'g..gggg~~...~',
          '..gF ggg....g',
          'VVgF.g.....g ',
          'VV....g..g   ',
          'gg...gg..g   ',
          '  gg...gg    '
        ],
        routes:[['塘头',10,1], ['塘西桥',2,3]]
      }
    }
  },
  云南: {
    name:'云崖梯城',
    court:[
      '   #######   ',
      '  ##..C..##  ',
      ' ##..g.g..## ',
      '##..#...#..##',
      '#..g##.##g..#',
      '#..M.VVV.M..#',
      '#g.MM..KMM.g#',
      '#..g...K.g..#',
      '######+######',
      'ggggg...ggggg'
    ],
    roads:{
      成都: {
        name:'盘蛇七折', barrier: '绝壁',
        advance: 2,
        tactic:'上下两关分别在东西两端，中间折过山村和独哨。骑兵沿梯田走，步弓越岭可截住上关的援军。',
        rows:[
          '   FF...gg   ',
          '  FF.K.. Fg  ',
          '  FgKK..FFg  ',
          ' ##+####MMM  ',
          ' MM..gggM Mg ',
          ' Mg..g.Fg.gg ',
          ' gV.F..FgK.g ',
          ' gVM MgFg..g ',
          ' gVMMM.g...g ',
          '  MM######+##',
          '   Mggg.g...M',
          '  Mg...g..g M',
          '  Mg.gFgg.ggM',
          '   g. Fg..gg ',
          '  g...gg...g ',
          '   g....g.gg ',
          '   gg...g..g ',
          '    ggg...ggg'
        ],
        routes:[['上箐关',3,3], ['石阶关',10,9]]
      }
    }
  },
  巴郡: {
    name:'石关叠城',
    court:[
      ' ########  ',
      '##......## ',
      '#.g..C...##',
      '#..M......#',
      '#..M#.#.g.#',
      '#.V.#.#.F.#',
      '#.V......K#',
      '###++###+##',
      'ggg......gg'
    ],
    roads:{
      武陵: {
        name:'涪江栈口', barrier: '绝壁',
        tactic:'石营守着双列下桥，窄上桥直通城下。可经东岸村落绕行，也可先渡下桥争西边栈道。',
        rows:[
          ' g.......g ',
          ' g.Kg~~gg. ',
          'MM.K.~~.g. ',
          '  g..bb...g',
          '  g.g~~.F g',
          ' M.gg~~gFFg',
          ' MKK.~~.g.g',
          ' MgK.bb...g',
          '  gg.bb.gVg',
          '   gg~~g..g',
          '   ggg..gg ',
          '  gg.....g ',
          '   gg....g ',
          '    ...g..g',
          '    gg....g'
        ],
        routes:[['涪江上桥',5,3], ['石营',3,6]]
      },
      成都: {
        name:'峡江折关', barrier: '绝壁',
        tactic:'折关窄口只容一队。南面长营便于集结，西坡翻过石岭能抢到崖村，绕击关门。',
        rows:[
          ' g..g...gg ',
          ' g......ggM',
          ' ggF g..K M',
          '.VgFFgg..M ',
          '.VVMMg..gM ',
          'ggM ###+## ',
          'g. gg....g ',
          '..gg.g.g.F ',
          'g.KKKggg F ',
          'gg....g    ',
          ' gg.F.gg   ',
          ' g..F.ggg  ',
          'g...gg..g  ',
          ' .gg....g  ',
          ' gg..gggg  '
        ],
        routes:[['折关',7,5], ['崖村',1,4]]
      }
    }
  },
  武陵: {
    name:'桃林溪城',
    court:[
      '###########  ',
      '#.F.....g.## ',
      '#.F..C..g..##',
      '#.....ggFF..#',
      '#.VV.FFF....#',
      '##.V..g..KK.#',
      ' #..g.....K.#',
      '######++#####',
      'ggg....gg..gg'
    ],
    roads:{
      襄阳: {
        name:'云泽苇荡', barrier: '密林',
        tactic:'草洲把苇荡分成几股水道。东南营便于集结，西堤只容少数步骑，水军可从中洲涉滩抢北营。',
        rows:[
          ' ggg..F.g..g ',
          ' g.... Fg... ',
          'F..KKKggg~g. ',
          ' .g~~~gg~~~.g',
          'g.g~~~ff~~~.g',
          '..gg~g.g~~g.g',
          ' g~ggg..~~g.g',
          ' g~~~g.g~gg.g',
          'ggg~~gggg.g.g',
          ' g.g~gg.gg..g',
          '  g..g..KKK.g',
          '   gggg...K.g',
          '   F.g....ggg',
          '   g....... g',
          '   ggg..gggg '
        ],
        routes:[['苇门营',4,2], ['草洲',6,5]]
      },
      零陵: {
        name:'桃溪花陌', barrier: '密林',
        tactic:'落英桥只宽一格，北面桃溪村有六个驻位。先占南庄再渡溪，或沿西侧林径绕过桥头。',
        rows:[
          ' gg..FFg....g',
          ' ...gF g..Fgg',
          ' F.g..Fgg.F F',
          ' F.gg.ggg..F ',
          'g..~~VVg~~g. ',
          'g.g~~VVV~~g.g',
          'g.g~~gVg~~g.g',
          'g....g..g...g',
          '. g~~~b~~~g.g',
          '.Fggg~b~ggg.F',
          ' ggg.gg...g.F',
          'ggg..Vg....g ',
          ' gg.VVg... g ',
          '  g.....g.g  ',
          '  ggg..ggg   '
        ],
        routes:[['桃溪村',6,5], ['落英桥',6,8]]
      },
      巴郡: {
        name:'沅水背湾', barrier: '绝壁',
        tactic:'南岸长村贴江展开。西路穿山口直抵城门，东路绕过石山抢回湾营，可截断沿江回援。',
        rows:[
          ' gg.....g..gg',
          ' ...g. Mg... ',
          '..Mgg.MM.KK. ',
          'g.M g.Mg..Kgg',
          'g.gM.g g.g~~~',
          'g..g.g...g~~~',
          ' g.g.~~~gg~~~',
          ' F.g.~~~~~~~~',
          ' g.ggg~~~~~~~',
          '.gg...gggg~~~',
          '..gg..VVVgg~~',
          'g.. F...VVgg~',
          'gg.FFgg...gg ',
          'gg.g..g....g ',
          ' ..g.g....gg ',
          ' g....gggg   '
        ],
        routes:[['石山口',3,4], ['回湾营',10,2]]
      }
    }
  },
  长沙: {
    name:'湘麓三门',
    court:[
      ' ##############',
      '##.VV.gg...F..#',
      '#..V.....#.F..#',
      '#..g...C.#..K.#',
      '#..g.....#..K.#',
      '#..F.##.##..g.#',
      '#..F........g.#',
      '#.....KKK.....#',
      '##+####++###+##',
      'gg...g...g...gg'
    ],
    roads:{
      江夏: {
        name:'橘洲对渡', barrier: '密林',
        tactic:'橘洲东桥能并排入洲，西桥只够一列。岛上两处小营相隔不远，攻方可择机换岸转攻三门。',
        rows:[
          ' g..g.......gg ',
          ' ...gg.KKgg.VV ',
          'gg.~~g...g~~..g',
          'g..~~..F.g~~..g',
          ' ..bb..F.g~~. g',
          ' ..~~.KK..~~.Fg',
          'gV.~~gg.g.~~...',
          'gV.~~gg.g.bb..g',
          'g..~~.g.g.bb..g',
          'g.g~~..ggg~~.. ',
          'gggg~g..gg~ggg ',
          '  .gggg.ggg..g ',
          ' gg..........g ',
          '  g... ..g..g  ',
          '  gg.gg..g.gg  ',
          '   ggggg..gg   '
        ],
        routes:[['橘洲西桥',3,4], ['橘洲东桥',11,7]]
      },
      柴桑: {
        name:'浏阳石垒', barrier: '绝壁',
        avenues: [[6, 8, 5]],
        tactic:'东路过村抢浏阳关，西路沿山麓小营穿过断垣。中路草地宽，适合佯攻后迅速换翼。',
        rows:[
          ' g.gMMgg.gg...g',
          ' ..M M.g...g.. ',
          '.g.Mgg.KKK.FFg ',
          '.F.gg..gg.FFF.g',
          'FF.K...##...F.g',
          'g.KKg..##....gg',
          'gg.M##.#####+##',
          'g.. ggg..gg..g.',
          'g.gMgg...gg.V..',
          'g..Fg.......VVg',
          ' g..g.....gg.. ',
          '   g......g..g ',
          '  gg......ggg.g',
          '   ggg...g..g.g',
          '    ggg..g...gg'
        ],
        routes:[['浏阳关',12,6], ['麓前营',3,5]]
      },
      桂阳: {
        name:'衡岭茶畦', barrier: '密林',
        tactic:'岭间村沿茶畦逐级错开。步弓可由西营压进，骑兵走东侧长田埂，先取山脚哨营。',
        rows:[
          ' g..gg...g.g..g',
          ' gg.FFg..gg... ',
          ' Mg.F Fg.g...K ',
          ' Mg...FF.gg..Kg',
          '  MFg.VV..g.F.g',
          '  MMFFgVV...F.g',
          '   MF F.Vg..F.g',
          '   g..FFg.gFF.g',
          '  g ... FggFg.g',
          ' g..g...FFggg.g',
          ' g.KK.g.. Fg..g',
          ' ggK..ggg..g.g ',
          '  gg.....g.... ',
          '   g...FFgg... ',
          '    g..g....gg ',
          '    ggg..gggg  '
        ],
        routes:[['岭间村',7,4], ['长田埂',13,6]]
      },
      襄阳: {
        name:'岳麓山路', barrier: '绝壁',
        tactic:'两谷在山麓合拢，营寨横挡谷口。西侧驿村能掩护步军，东侧快骑过小营后可直接压向东门。',
        rows:[
          ' g.gg...ggg... ',
          ' .VgF F..gg.. g',
          ' VVgFMF...gKK.g',
          'g..FMM gg....g ',
          'g..gMMMKKKggg  ',
          'g...MMg.K..gg  ',
          'Fg.g Mg.gM M   ',
          ' F..gMg..MMFg  ',
          ' g..ggg.. MFg  ',
          ' gg......gg.g  ',
          ' g.g.gggg..g   ',
          ' ..g....ggg    ',
          ' g....F..gg    ',
          'gg..gg ..gg    ',
          ' gg....g..g    ',
          '  ggg...gg     '
        ],
        routes:[['林驿村',2,2], ['双谷营',8,4]]
      }
    }
  },
  柴桑: {
    name:'江防水寨',
    court:[
      ' ############### ',
      '##..g..KK...gg.##',
      '#........C......#',
      '#...##.....##.VV#',
      '#.~g....#....g~.#',
      '#.~g....#....g~.#',
      '#.~gg.g.#.g.gg~.#',
      '#.gK.........gg.#',
      '#..K..g...g..KK.#',
      '####++#####++####',
      'ggg...ggggg...ggg'
    ],
    roads:{
      会稽: {
        name:'海门沙埠', barrier: '密林',
        tactic:'沙埠石桥只容一路，南侧村落沿岸折向东。可从长营分出水军，借东滩横渡深湾。',
        rows:[
          ' gg......gg..ggg ',
          ' gg.g.g FFFg...g ',
          ' ...gKK.FFg.gg.. ',
          'g.~ggK..FF..g~~gg',
          'g.~~~g.ggg..g~~~g',
          'gg~~gg...~~~f~~~~',
          'g~~~ggg~b~~~f~~~~',
          '~~~~~~~~b~~~f~~~~',
          '~~ggg~~~.gggg.~~~',
          'gg..gggVV...ggg~~',
          'g.. Fgg.VVggg..g~',
          ' g..Fg.gggg....gg',
          '  g..g....g.KKK. ',
          '   gg....g.....g ',
          '    g ...g.g..g. ',
          '     gggg......gg'
        ],
        routes:[['沙埠桥',8,6], ['桥外村',8,9]]
      },
      豫章: {
        name:'彭蠡双堤', barrier: '密林',
        avenues: [[3, 6, 4], [11, 7, 4]],
        tactic:'彭蠡双堤分别对着两座宽门。西堤哨营纵深两格，东堤方寨可容四队，水军可横穿浅水换翼。',
        rows:[
          ' g....ggggg....gg',
          ' .g .g~~~~~g...gg',
          ' ggF.g~~~~~g.FF.g',
          ' gg.Kg~~~~~g.F .g',
          ' gg.Kg~~~~~g.... ',
          ' g...g~~~~~~gKKg ',
          'gg...g~~~~~~gKKg ',
          ' gg..gfffff....g ',
          ' g~..g~~~~~...gg ',
          ' g~..gg~~~g..gg  ',
          ' ggg..g~~~g..gg  ',
          '  g.g.ggggg..ggg ',
          '  g.....VV.gg. g ',
          '  ggg..VVV.....g ',
          '   g.gg...g.ggg  ',
          '   gg...g....g   ',
          '    ggggggggg    '
        ],
        routes:[['芦堤哨',4,4], ['螺洲哨',13,6]]
      },
      长沙: {
        name:'幕阜险塞', barrier: '绝壁',
        avenues: [[3, 3, 4]],
        tactic:'关前长村适合集结，关口只容单列。左翼可先占竹岭小营，沿山道绕到关后的营寨。',
        rows:[
          ' g...g..F...gggg ',
          ' ...g Fg.Fgg..gg ',
          'Fg.g.MMgg......  ',
          'FFg..M ..g..KK.  ',
          ' Fg..MMgg....Kg  ',
          '  g..M M#####+###',
          '  g..MMg.g...g..g',
          ' gg..Mg..ggggg..g',
          ' g.KKg...g..VVVgg',
          ' g..gg.g..FFgV.g ',
          ' ggg..g..F F..g  ',
          ' ..g....gFFg.g   ',
          ' .......ggg.gg   ',
          'ggg......g.gg    ',
          'g ....g..ggg     '
        ],
        routes:[['幕阜关',13,5], ['青竹岭',5,4]]
      },
      庐江: {
        name:'湓浦江津', barrier: '密林',
        advance: 2, rallyX: 10, watchTurns: 5,
        tactic:'南埠营在宽桥一侧。登洲后要在横营前转向西桥，水军可沿东侧浅滩先行登岸。',
        rows:[
          ' ggg...ggg..g..g ',
          ' ...g...F...VV.. ',
          'ggg.g. Fg.gggV..g',
          '~~~b~~~~~~~~~~ff~',
          '~~~b~~~~~~~~~~ff~',
          'ggg..ggg~~~~g...g',
          'g g..g...gggg...g',
          ' F..ggg.KKK...ggg',
          ' g..g~~ggg...g~~~',
          'ggg~~~~~~~bb~~~~~',
          '~~~~~~~~~~bb~~~~~',
          '~~~~~~~~~~bb~~~~~',
          'gggg~~~gg..KKg~~~',
          'g.g.gg......Kgggg',
          'gg...gg...gg...g ',
          ' g..VV...FgF..g. ',
          ' gg.....g Fg..gg ',
          '  gggggggg.gg... '
        ],
        routes:[['湓浦上桥',3,3], ['南埠营',11,12]]
      }
    }
  },
  零陵: {
    name:'潇湘曲郭',
    court:[
      ' ######### ',
      '##...C...##',
      '#.......F.#',
      '#.g..#..F.#',
      '#.gK.#.VV.#',
      '##...###V.#',
      ' #........#',
      ' #...g...##',
      '#####++####',
      'ggg......gg'
    ],
    roads:{
      桂阳: {
        name:'二水合流', barrier: '密林',
        tactic:'两溪夹着合口营，东桥宽、西桥窄。左岸借水村牵制，东翼过桥后可从合流处逼近双道城门。',
        rows:[
          ' g........ ',
          '..ggKKK.gg ',
          '..~~.Kg~~.g',
          '.g~~g.g~~.g',
          '.gbb...bb.g',
          '.g~~.Fgbb.g',
          '..~~ggg~~.g',
          'VVg~~g~~g.g',
          'gVg~~~~~ggg',
          'g..g~~~ggg ',
          'gg.g~~~.g. ',
          ' gg.~~~..gF',
          ' g..g~g... ',
          ' gg.ggg...g',
          ' gg...g..gg',
          '  ggg...gg '
        ],
        routes:[['合口营',5,1], ['东溪桥',8,4]]
      },
      武陵: {
        name:'九疑峒道', barrier: '绝壁',
        tactic:'药村在西坡高处，东路由石道北上。用山脚营接应后队，步兵可趁骑兵引开守军时翻越岭脊。',
        rows:[
          ' MMg....ggg',
          'MMgV.g..FFF',
          'M.gVVg..Fgg',
          'g.gFMM .gg ',
          '..gF MM.gM ',
          '.gggg M.g  ',
          'ggg Mgg.g  ',
          ' FgMM.KKg  ',
          '  gM .KgFM ',
          '  g....gFFM',
          ' g..gg.g.F ',
          'gF.F Fgg..g',
          ' ..Fgg....g',
          'F......gg.g',
          ' gg.....gg ',
          ' ggg.ggg   '
        ],
        routes:[['采药村',3,2], ['石道',7,5]]
      }
    }
  },
  桂阳: {
    name:'岭南铜关',
    court:[
      ' ########### ',
      '##.g...g...##',
      '#..g#..gVV..#',
      '#.C.#....VF.#',
      '#...###...F.#',
      '##...g.KKK..#',
      ' #.g.g..##..#',
      ' #......g...#',
      '##+#####+####',
      'g...ggg...ggg'
    ],
    roads:{
      长沙: {
        name:'耒水砾滩', barrier: '绝壁',
        tactic:'西岸砾滩桥挨着城门。东岸沿河村道通往马鞍营，骑兵可先占村后攻营，分散守桥兵力。',
        rows:[
          ' g..Fgg....gg',
          ' ..gF Fg..gg ',
          'gg.ggFg...MM ',
          '~~b~~gggM MM.',
          '~~b~~ggMMgKK.',
          'gg.g~~~ g.KK.',
          ' ..gg~~Mg.g.g',
          ' Mggg~~gg.g.g',
          ' Mg..~~~g.V.g',
          '  g..g~~g.V.g',
          ' g....gggg.. ',
          'gg.g gg...ggg',
          ' ...gg....gg ',
          ' g...g..Fgg  ',
          ' ggg..gggg   '
        ],
        routes:[['砾滩桥',2,3], ['马鞍营',10,4]]
      },
      豫章: {
        name:'铜山矿径', barrier: '绝壁',
        tactic:'炉边村占住两条矿径的交会处。西路翻岭直逼矿营，东路沿长道出谷，适合骑兵绕行。',
        rows:[
          ' g....gg...gg',
          ' F.gKKMM....g',
          'gg.g.. Mgg.. ',
          '...ggMMM..Fg ',
          'FFg.. MM..FF ',
          '  Fg.MMg.g F ',
          ' MMg.gg....g ',
          '  M .VV.FF.g ',
          '  MMgVVFFF.g ',
          '   MMV.gM g.g',
          '  M Mg.gMM..g',
          '  g....gg.g. ',
          '  gg..ggg.g. ',
          '   gg....... ',
          '   gg...g..gg',
          '    gg.g..gg '
        ],
        routes:[['铜山脊',6,4], ['炉边村',5,7]]
      },
      零陵: {
        name:'舂陵折驿', barrier: '密林',
        avenues: [[2, 4, 3]],
        tactic:'东面上驿门对着一条窄路，村口有下营接应。西翼穿过下垒缺口后可沿林缘绕过上驿。',
        rows:[
          ' g.ggg...gg  ',
          ' ..F g..g.   ',
          ' ggFFg..g.g  ',
          '.ggg##+##### ',
          'g....g....ggg',
          'g....FFgV.ggg',
          'F....FFgVVVgg',
          '###.####.###g',
          'ggg...g.....g',
          ' ....g..KF..g',
          ' g..gF..KFgg ',
          ' g.F Fgg..g  ',
          'gg...gg..gg  ',
          'g .g..g..g   ',
          'g..g....gg   ',
          'ggg..gggg    '
        ],
        routes:[['上驿门',6,3], ['下垒口',3,7]]
      }
    }
  },
  豫章: {
    name:'赣川府城',
    court:[
      ' ############  ',
      '##.....g....## ',
      '#..KK..gF....##',
      '#.gK.#....VV..#',
      '#.g..#.C...Vg.#',
      '#..###...###g.#',
      '#......KK.....#',
      '#g.FF.g...FF..#',
      '#.............#',
      '####++####+####',
      'gggg........ggg'
    ],
    roads:{
      柴桑: {
        name:'赣口回澜', barrier: '密林',
        avenues: [[9, 7, 4]],
        tactic:'赣口中桥能横向并行换岸。芦村护着东堤入口，西岸小营可截击换岸的先头兵。',
        rows:[
          ' ...g~~g....gg ',
          ' .g.g~~ggg..KK ',
          'ggF.g~~ FF.g.. ',
          'gF ..~~gFg...gg',
          'g..gg~~gg..gg~g',
          '...g.bb...g~~~g',
          'KKg..bbgggg~~gg',
          'K.ggg~~~g...VVg',
          'g...gg~~~...VVg',
          'g.F.gg~~~..F .g',
          'g. .gg~ff..FF.g',
          ' .g.gg~~~g...gg',
          ' g...g~~gg...gg',
          ' gg..ggg....g  ',
          '  ggg...g..g.g ',
          '   gg.g.....gg ',
          '    gggg...gg  '
        ],
        routes:[['赣口中桥',6,5], ['芦村',13,7]]
      },
      桂阳: {
        name:'西山樟道', barrier: '密林',
        tactic:'樟林村沿西山小径折向谷底。步卒可从村后跨过石脊，骑兵沿东谷北上，与步军合攻石脊营。',
        rows:[
          ' gg....g.g..ggg',
          ' g.. FgF.FFg.. ',
          ' g..FFgF..gKKF ',
          'F.Fg..g g.gK.gM',
          ' .FF..gggMMM.MM',
          '.. F.gFgM MM.g ',
          'gF..VVFgMMMg.g ',
          'Fg..gVF.gggg.g ',
          ' Fg....FFg...g ',
          ' Fg...FFFgg..g ',
          ' F g..gFg..ggM ',
          ' FFg..gg...gg  ',
          'gg........g    ',
          ' ..Fg..gg.gg   ',
          ' g. g.g....g   ',
          ' ggg..g..ggg   '
        ],
        routes:[['樟林村',5,6], ['石脊营',11,3]]
      }
    }
  }
};
