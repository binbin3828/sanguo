// 每座城共用一片城内战场，来路从下方接入。空格表示地图外。
// 地标坐标以各自外场 rows 的左上角为原点，不含城内高度。
export const southFronts = {
  襄阳: {
    name:'汉津重镇',
    court:[
      ' ############# ',
      '##....g......##',
      '#..V.......K..#',
      '#.g...#C#....g#',
      '#.....#.#.ggg.#',
      '#..##.....##..#',
      '#..g...K...g..#',
      '#.............#',
      '###+########+##',
      'gg.....g.....gg'
    ],
    roads:{
      宛城: {
        name:'樊堤横渡',
        tactic:'樊堤两桥相隔甚远，骑兵可沿左岸直抵城门，右路先夺桥头营再过江。',
        rows:[
          'gF..gg...gg...F',
          'FF..g..K....g.F',
          'gg..ggggg..g..g',
          '~g..gg~~~~~g..g',
          '~~~b~~~~~~~~b~~',
          '~~~b~~~~~~~~b~~',
          '~~~b~~~~ggg~b~~',
          'gg..g~gggg..K.g',
          'F...gggg.....gF',
          'Fg.V.....gg.FFF',
          ' F.g.g..gg..FF ',
          ' g...ggFFgg.gg ',
          'gg...gF..gg..g ',
          'gg..gg...g...g ',
          'ggg.........g  ',
          ' gggg.ggg..gg  '
        ],
        routes:[['樊堤桥',3,5], ['沙嘴营',12,7]]
      },
      江夏: {
        name:'鱼梁洲汊',
        tactic:'两汊之间只有洲脊能落脚，步兵可从下桥登洲，水军沿右汊截住上桥。',
        rows:[
          'gg..Vg...gg...g',
          'g.F..gg.gggg..F',
          'FF.gg~~.gg..ggg',
          'gg~~~~~~~~~b~~~',
          '~~~~~~~~~~~b~~~',
          '~~~ggggK....gg~',
          '~gg......ggggg~',
          'gggg..Fggg~~~~~',
          '~~~~b~~~~~~~~~~',
          '~~~~b~~~~~~ff~~',
          'gggg..ggg~~gggg',
          'F..g...Vggg...g',
          ' g..ggggg...g.g',
          ' g........g..gg',
          ' .gg..g......g ',
          '  gggg...gggg  '
        ],
        routes:[['鱼梁营',7,5], ['上汊桥',11,4]]
      },
      长沙: {
        name:'岘山夹道',
        tactic:'山脊直抵城下，弓兵沿山腰逐段压进，骑兵可走谷道绕开林坡。',
        rows:[
          'gg...gFMg..F.g ',
          'gg.FgMFMg..F.gg',
          'gV..FMMFg...ggg',
          'gg...MMFgF..FKg',
          ' g.F.gMMgFF..gg',
          ' Mg..gMMMg...g ',
          ' MMg..gMMFF..g ',
          '  MFg..gMFg..g ',
          '  MMg..gFg.V.g ',
          '   MgF.....ggF ',
          '   FFg...gg..F ',
          '  Fg..ggg...ggg',
          '  gg...g...g.gg',
          '  gg......g..gg',
          '   gg...g..g.gg',
          '    ggggg....gg'
        ],
        routes:[['岘山腰',6,4], ['谷口村',11,8]]
      },
      武陵: {
        name:'檀溪绕垒',
        tactic:'前垒留有两处缺口，分兵穿林牵制右营，主队经溪桥夺左门。',
        rows:[
          ' g....gg.g....g',
          'gg..gFFF.ggg..g',
          'g...ggF..gFg..F',
          'gg.gg.g...gggFF',
          '~~b~~~~gggg.ggg',
          '~~b~~~~~gg..K.g',
          'g...gg~~~g#.###',
          'g...V.g~~g...gg',
          '#.#####~FgFg..g',
          'g...ggFFFg..g  ',
          'Fg..ggg..g.g   ',
          'FFg.g...g.gg   ',
          'gg..gg..g..gg  ',
          'g...g......g   ',
          'gg....g...gg   ',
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
      '#......K....#',
      '#..g.#....V.#',
      '#..g.#.C....#',
      '#.~g.#....gg#',
      '#.~g...##..g#',
      '#.......gg.g#',
      '###+####+####',
      'gg...gg....gg'
    ],
    roads:{
      庐江: {
        name:'沙湖长堤',
        tactic:'湖湾把长堤压成一线，步兵守堤营，轻骑可沿盐村一侧转向右门。',
        rows:[
          'g...ggg.....g',
          'ggg.....FF..F',
          'g~g.gK.gF.ggF',
          '~~~.gg~~g...g',
          '~~~..~~~g.V.g',
          '~~~K.~~~~..g ',
          '~~~..~~~~.gg ',
          '~~g.g~~~g..g ',
          '~gg.g~~gg...g',
          'gF..ggg...g.g',
          'FFg....gggg.g',
          ' Fg....g.F..g',
          ' gg..g...g..g',
          '  gg....g...g',
          '  ggggg....gg'
        ],
        routes:[['长堤营',3,5], ['盐村',10,4]]
      },
      长沙: {
        name:'泊舟夹汀',
        tactic:'河港纵贯阵前，两岸可各自攻门，也可在系舟桥合兵抢占北岸营。',
        rows:[
          'gg..g..g...gg',
          'g..g.K.gg...g',
          'g.Fggg~~gg..g',
          '..Fgg~~~ggV.g',
          '..g..~~~gg..F',
          'gg...bbbg...F',
          'Fg..g~~~g.ggg',
          'FFg.g~~~g.g..',
          ' gg.g~fg..g.g',
          ' gg.g~fg..K.g',
          'gg...gg..g...',
          'g..V...gggg..',
          'gg...gg....gg',
          'ggg..g....gg ',
          ' gg.....ggg  '
        ],
        routes:[['系舟桥',6,5], ['北岸营',5,1]]
      },
      襄阳: {
        name:'汉口斜津',
        tactic:'汉水斜切河滩，西桥便于步骑合进，水军可从柳汀旁的浅滩绕向村后。',
        rows:[
          '.g...Fgg....g',
          'gg...FFg.gggg',
          'F..g.gg..gg~~',
          'Fg..g...Vg~~~',
          'gg...ggggff~~',
          'gg..g~~ff~~~~',
          '~~b~~~~~~~~~g',
          '~~b~~~~~ggggg',
          'gg..~gggg..g ',
          'gK..gg...Fg  ',
          'gg...gg..Fg  ',
          'gg.gFgg...g  ',
          'g...FFg...gg ',
          'gg..gg.g..gg ',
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
      ' ##....g.....##',
      '##.V..gK...g..#',
      '#..g..###..g..#',
      '#..........C..#',
      '#.K.##.......##',
      '#...##.FFgg...#',
      '#g.....g......#',
      '####+####+#####',
      'gggg..g....gggg'
    ],
    roads:{
      建业: {
        name:'皖水争梁',
        tactic:'皖水长桥正对右门，桥头营可供步兵立足，左路沿山脚穿村绕至侧门。',
        rows:[
          ' g.....g....Fgg',
          'ggFF..gg.....Fg',
          'gFF..ggg.K..g.g',
          'g..g..~~~b~~~~~',
          '..gV.g~~~b~~~~~',
          'M..ggg~~~b~~~~~',
          'MM..gg~~~b~~~gg',
          ' Mg.ggggg....gF',
          '  M...ggg..FFFg',
          '  gg...gg..ggg.',
          '   g...FF..g...',
          '   g.gggF..g.K.',
          '  gg.....gg....',
          '   ggg..g....gg',
          '    gggg....ggg'
        ],
        routes:[['槐里',3,4], ['皖水营',9,2]]
      },
      柴桑: {
        name:'雷池堑岸',
        tactic:'两道堑口分列池畔，骑兵从右侧草岸绕后，步兵沿营前窄路逼门。',
        rows:[
          'g..F..g.....gg ',
          'gg..g....gg...g',
          'Fg.gK.g..V..ggg',
          '###.#######.###',
          'ggg.g~~gg...g.g',
          '.g..g~~~~g...gg',
          'gg..~~~~~~~g..g',
          'ggg.~~~~gggg..g',
          ' Fggg~gg...g..g',
          ' FF.gg..F...ggg',
          '  g...gFF...gF ',
          '  g..gg......g ',
          '  gg....g..Kggg',
          '   g..g....g..g',
          '   gggg..ggg..g',
          '    ggggg....gg'
        ],
        routes:[['雷池垒',4,2], ['东堑口',11,3]]
      },
      江夏: {
        name:'潜岭分兵',
        tactic:'岩岭间两处营地相互错开，弓兵可压住中间山口，骑兵沿林外平地迂回。',
        rows:[
          'gggg.....gggg  ',
          'ggg...gF..gFgg ',
          'g..K..FFg.gFFgg',
          'g..MM.Fg......g',
          '..gMMg..gMMg..g',
          'V..gMM.gMMMg..g',
          '...gMM..MMg..K.',
          'gg..gg..gg..g..',
          'Fg....gg..gggg ',
          ' Fgg..g...gFF  ',
          '  g..ggg.FFF   ',
          ' g..gg...gg    ',
          'gg..g..g.gg    ',
          'g..g......gg   ',
          'gg....ggg.g    ',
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
      '#..gg...gg..#',
      '#.F...#...V.#',
      '#.F..###....#',
      '#g....#...g.#',
      '#..K........#',
      '###+#####+###',
      'gg...ggg...gg'
    ],
    roads:{
      柴桑: {
        name:'若耶竹径',
        tactic:'竹林把山道分成窄径，左路直通山营，右路绕溪尾进村，骑兵宜走右路。',
        rows:[
          ' Mg...FFF..g ',
          'MMg.FFFgg..gg',
          'Mg..FFgg..V.g',
          'gg.Kggg.g..gg',
          ' Fg.g~g.gF..g',
          '  g.F~~ggF..g',
          '  F.F~~~g..Fg',
          '  F.FF~gg.gF ',
          ' Fg..gg...gg ',
          ' Fg.Fg..g..g ',
          '  ggFg..F..g ',
          '   ggg..F.g  ',
          '  ggg..g..g  ',
          '  g...g...gg ',
          ' gg....g..gg ',
          'gg....ggggg  '
        ],
        routes:[['竹坞',3,3], ['若耶村',10,2]]
      },
      建业: {
        name:'鉴湖石塘',
        tactic:'湖面逼近石塘，骑兵沿塘头抢右门，步兵过短桥可从左岸村舍接应。',
        rows:[
          'gg....g....gg',
          'gV.gg~~g....g',
          'gg..~~~~g...g',
          '~~b~~~~~~.g.g',
          '~~b~~~~~~.gK.',
          'gg..g~~~~.g.g',
          'gF...gg~~g..~',
          'gFg...g~~g..~',
          'gg..gg~~~g..~',
          'g..gggg~~g..~',
          '..gFFggg....g',
          'VggF.g.....g ',
          'g.....g..gg  ',
          'gg...gg..g   ',
          ' ggg...gg    '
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
      '#..M..V..M..#',
      '#g.MM...MM.g#',
      '#..g..K..g..#',
      '######+######',
      'ggggg...ggggg'
    ],
    roads:{
      成都: {
        name:'盘蛇七折',
        advance: 2,
        tactic:'上下两关错开，骑兵沿梯田找平路，步弓可借山脊直切村后关口。',
        rows:[
          '   FF...gg   ',
          '  FF.g..FFg  ',
          '  FggK..FFg  ',
          ' ##+####MMM  ',
          ' MM..gggMMMg ',
          ' Mg..g.Fg.gg ',
          ' g..F..Fg..g ',
          ' gVMMMgFg..g ',
          ' ggMMM.g...g ',
          '  MM######+##',
          '   Mggg.g...M',
          '  Mg...g..gMM',
          '  Mg.gFgg.ggM',
          '  gg.FFg..gg ',
          '  g...gg...g ',
          '   g....g.ggg',
          '   gg...g..gg',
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
      '#........K#',
      '###+####+##',
      'ggg......gg'
    ],
    roads:{
      武陵: {
        name:'涪江栈口',
        tactic:'狭长栈口贴江伸展，上桥可截守军回路，下桥通往石营，勿在桥面拥堵。',
        rows:[
          'gg.......g ',
          'Mg..g~~gg.g',
          'MM.K.~~.g.g',
          ' Mg..bb...g',
          ' Mg.g~~.FFg',
          ' M.gg~~gFFg',
          ' MgK.~~.g.g',
          ' Mg..bb...g',
          '  gg.~~.gVg',
          '   gg~~g..g',
          '   ggg..ggg',
          '  gg.....gg',
          '   gg....g ',
          '   g...g..g',
          '    gg....g'
        ],
        routes:[['涪江上桥',5,3], ['石营',3,6]]
      },
      成都: {
        name:'峡江折关',
        tactic:'石关前仅容一路通行，左坡可翻山绕至关后，弓兵宜先占崖村。',
        rows:[
          ' g..g...gg ',
          'gg......ggM',
          'gggFFg..KMM',
          '..gFFgg..M ',
          '.VgMMg..gM ',
          'ggMM###+## ',
          'g.Mgg....g ',
          '..gg.g.g.F ',
          'g.K..gggFF ',
          'gg....gFF  ',
          'ggg.F.gg   ',
          'gg..F.ggg  ',
          'g...gg..g  ',
          'g.gg....g  ',
          'ggg..gggg  '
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
      '#..V.FFF....#',
      '##....g...K.#',
      ' #..g.......#',
      '####+####+###',
      'ggg...ggg..gg'
    ],
    roads:{
      襄阳: {
        name:'云泽苇荡',
        tactic:'苇荡中间留有草洲，水军可穿浅滩夹击，骑兵沿左堤直取营口。',
        rows:[
          'gggg..F.g..g ',
          'gg....FFg...g',
          'F..gK.ggg~g.g',
          'F.g~~~gg~~~.g',
          'g.g~~~ff~~~.g',
          '..gg~g.g~~g.g',
          '.g~ggg..~~g.g',
          'gg~~~g.g~gg.g',
          'ggg~~gggg.g.g',
          ' g.g~gg.gg..g',
          '  g..g....K.g',
          '  Fgggg...g.g',
          '  FF.g....ggg',
          '   g.......gg',
          '   ggg..gggg '
        ],
        routes:[['苇门营',4,2], ['草洲',6,5]]
      },
      零陵: {
        name:'桃溪花陌',
        tactic:'落英桥直通桃溪村，步兵可沿左侧林径上行，骑兵则在桥头平地展开。',
        rows:[
          ' gg..FFg....g',
          'g...gFFg..Fgg',
          'FF.g..Fgg.FFF',
          'FF.gg.ggg..Fg',
          'g..~~.gg~~g.g',
          'g.g~~gVg~~g.g',
          'g.g~~ggg~~g.g',
          'g....g..g...g',
          '.Fg~~~b~~~g.g',
          '.Fggg~b~ggg.F',
          'Fggg.gg...g.F',
          'ggg...g....g ',
          ' gg..Vg...gg ',
          '  g.....g.g  ',
          '  ggg..ggg   '
        ],
        routes:[['桃溪村',6,5], ['落英桥',6,8]]
      },
      巴郡: {
        name:'沅水背湾',
        tactic:'沿江东进先遇石山，弓兵可借山脚狭口牵制，骑兵绕过回水湾从右路进营。',
        rows:[
          'ggg.....g..gg',
          'g...g.MMg...g',
          '..Mgg.MM..K.g',
          'g.MMg.Mg...gg',
          'g.gM.gMg.g~~~',
          'g..g.g...g~~~',
          'Fg.g.~~~gg~~~',
          'FF.g.~~~~~~~~',
          'Fg.ggg~~~~~~~',
          '.gg...gggg~~~',
          '..gg...Vggg~~',
          'g..FF...gggg~',
          'gg.FFgg...gg ',
          'gg.g..g....g ',
          'g..g.g....gg ',
          'gg....gggg   '
        ],
        routes:[['石山口',3,4], ['回湾营',10,2]]
      }
    }
  },
  长沙: {
    name:'湘麓三门',
    court:[
      ' ##############',
      '##.V..gg...F..#',
      '#........#.F..#',
      '#..g...C.#..K.#',
      '#..g.....#....#',
      '#..F.##.##..g.#',
      '#..F........g.#',
      '#.....gKg.....#',
      '##+####+####+##',
      'gg...g...g...gg'
    ],
    roads:{
      江夏: {
        name:'橘洲对渡',
        tactic:'江心洲与两岸各有进路，步兵守住两座横桥，骑兵可沿城下平地换门。',
        rows:[
          'gg..g.......ggg',
          'g...gg.K.gg..Vg',
          'gg.~~g...g~~..g',
          'g..~~..F.g~~..g',
          'g..bb..F.g~~.Fg',
          'g..~~.Kg..~~.Fg',
          'gV.~~gg.g.~~...',
          'gg.~~gg.g.bb..g',
          'g..~~.g.g.~~..g',
          'g.g~~..ggg~~..g',
          'gggg~g..gg~gggg',
          ' g.gggg.ggg..g ',
          ' gg..........g ',
          '  g...F..g..g  ',
          '  gg.gg..g.gg  ',
          '   ggggg..gg   '
        ],
        routes:[['橘洲西桥',3,4], ['橘洲东桥',11,7]]
      },
      柴桑: {
        name:'浏阳石垒',
        tactic:'石垒前草地宽阔，骑兵可佯攻东关再折向中路，山脚的小营能掩护步兵。',
        rows:[
          'gg.gMMgg.gg...g',
          '...MMM.g...g..g',
          '.g.Mgg.gK..FFgg',
          '.F.gg..gg.FFF.g',
          'FF.....##...F.g',
          'g..Kg..##....gg',
          'gg.M##.#####+##',
          'g..Mggg..gg..g.',
          'g.gMgg...gg....',
          'g..Fg..g.....Vg',
          ' g..g.g...gg..g',
          '  gg......g..gg',
          '  gg..g...ggg.g',
          '   ggg...g..g.g',
          '    ggg..g...gg'
        ],
        routes:[['浏阳关',12,6], ['麓前营',3,5]]
      },
      桂阳: {
        name:'衡岭茶畦',
        tactic:'斜列山林把茶畦切成三段，步弓占岭间村落，骑兵顺右侧田埂争夺东门。',
        rows:[
          ' g..gg...g.g..g',
          'Mgg.FFg..gg...g',
          'MMg.FFFg.g...Kg',
          ' Mg...FF.gg...g',
          '  MFg..V..g.F.g',
          '  MMFFg.....F.g',
          '   MFFF..g..F.g',
          '   g..FFg.gFF.g',
          '  gg...FFggFg.g',
          ' g..g...FFggg.g',
          ' g.K..g..FFg..g',
          ' g.g..ggg..g.g ',
          '  gg.....g....g',
          '   g...FFgg...g',
          '   gg..g....gg ',
          '    ggg..gggg  '
        ],
        routes:[['岭间村',7,4], ['长田埂',13,6]]
      },
      襄阳: {
        name:'岳麓山路',
        tactic:'山麓驿道先窄后宽，中营正对两处谷口，左路可经林村直抵山下的城门。',
        rows:[
          'gg.gg...ggg... ',
          '...gFFF..gg...g',
          '..VgFMF...gK..g',
          'g..FMMMgg....g ',
          'g..gMMM.K.ggg  ',
          'g...MMg....gg  ',
          'Fg.gMMg.gMMM   ',
          'FF..gMg..MMFg  ',
          ' g..ggg..MMFg  ',
          ' gg......gg.g  ',
          'gg.g.gggg..g   ',
          'g..g....ggg    ',
          'gg....F..gg    ',
          'gg..ggF..gg    ',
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
      '##..g..K....gg.##',
      '#........C......#',
      '#...##.....##..V#',
      '#.~g....#....g~.#',
      '#.~g....#....g~.#',
      '#.~gg.g.#.g.gg~.#',
      '#.gg.........gg.#',
      '#..K..g...g...K.#',
      '####+#######+####',
      'ggg...ggggg...ggg'
    ],
    roads:{
      会稽: {
        name:'海门沙埠',
        tactic:'沙埠间石桥仅容一路，步兵尽快抢占桥外村落，水军可由东滩横渡深湾。',
        rows:[
          ' gg......gg..ggg ',
          'ggg.g.gFFFFg...gg',
          'g...gKg.FFg.gg..g',
          'g.~ggg..FF..g~~gg',
          'g.~~~g.ggg..g~~~g',
          'gg~~gg...~~~f~~~~',
          'g~~~ggg~b~~~f~~~~',
          '~~~~~~~~b~~~f~~~~',
          '~~ggg~~~.gggg.~~~',
          'gg..ggg.V...ggg~~',
          'g..FFgg...ggg..g~',
          ' g..Fg.gggg....gg',
          '  g..g....g..K..g',
          '   gg....g.....gg',
          '    gg...g.g..g.g',
          '     gggg......gg'
        ],
        routes:[['沙埠桥',8,6], ['桥外村',8,9]]
      },
      豫章: {
        name:'彭蠡双堤',
        tactic:'湖堤分向两门，骑兵沿堤抢营，水军穿过两堤间的浅水可就近支援。',
        rows:[
          'gg....ggggg....gg',
          'g.gF.g~~~~~g...gg',
          'gggF.g~~~~~g.FF.g',
          ' gg..g~~~~~g.FF.g',
          ' gg.Kg~~~~~g....g',
          ' g...g~~~~~~g..gg',
          'gg.g.g~~~~~~gK.g ',
          'ggg..gfffffgg..g ',
          'gg~g.g~~~~~g..gg ',
          ' g~g.gg~~~gg.gg  ',
          ' ggg..g~~~g.ggg  ',
          '  g.g.ggggg..ggg ',
          '  g.....V..gg..g ',
          '  ggg..g.g.....g ',
          '   g.gg...g.ggg  ',
          '   gg...g....g   ',
          '    ggggggggg    '
        ],
        routes:[['芦堤哨',4,4], ['螺洲哨',13,6]]
      },
      长沙: {
        name:'幕阜险塞',
        tactic:'关墙倚山，骑兵取关前村道，步兵沿左岭翻进营后，可避开正面堵截。',
        rows:[
          'gg...g..F...gggg ',
          'g...gFFg.Fgg..gg ',
          'Fg.g.MMgg......gg',
          'FFg..MM..g..K...g',
          ' Fg..MMgg.....ggg',
          '  gg.MMM#####+###',
          '  g..MMg.g...g..g',
          ' gg..Mg..ggggg..g',
          ' g.K.g...g...V.gg',
          ' g..gg.g..FFg..g ',
          'gggg..g..FFF..g  ',
          'g..g....gFFg.g   ',
          'g.......ggg.gg   ',
          'ggg......g.gg    ',
          'gg....g..ggg     '
        ],
        routes:[['幕阜关',13,5], ['青竹岭',5,4]]
      },
      庐江: {
        name:'湓浦江津',
        advance: 2, rallyX: 10, watchTurns: 5,
        tactic:'上下两道浮桥错开，先头步兵护住南埠营，后队沿林滩绕向上桥。',
        rows:[
          'gggg...ggg..g..gg',
          'g...g...F...V...g',
          'ggg.g.FFg.ggg...g',
          '~~~b~~~~~~~~~~ff~',
          '~~~b~~~~~~~~~~ff~',
          'ggg..ggg~~~~g...g',
          'gFg..g...gggg...g',
          'FF..ggg..K....ggg',
          'Fg..g~~ggg...g~~~',
          'ggg~~~~~~~b~~~~~~',
          '~~~~~~~~~~b~~~~~~',
          '~~~~~~~~~~b~~~~~~',
          'gggg~~~gg..Kgg~~~',
          'g.g.gg.......gggg',
          'gg...gg...gg...gg',
          ' g..V....FgF..g. ',
          ' gg.....gFFg..gg ',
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
      '#.gK.#....#',
      '##...###V.#',
      ' #........#',
      ' #...g...##',
      '#####+##+##',
      'ggg......gg'
    ],
    roads:{
      桂阳: {
        name:'二水合流',
        tactic:'两溪在城下合流，中岸小营扼守合口，步兵走外堤，水军可从合口穿插。',
        rows:[
          'gg........g',
          '..gg.K..ggg',
          '..~~..g~~.g',
          '.g~~g.g~~.g',
          '.gbb...bb.g',
          '.g~~.Fg~~.g',
          '..~~ggg~~.g',
          'V.g~~g~~g.g',
          'g.g~~~~~ggg',
          'g..g~~~gggF',
          'gg.g~~~.g.F',
          'ggg.~~~..gF',
          'gg..g~g...g',
          ' gg.ggg...g',
          ' gg...g..gg',
          '  ggg...gg '
        ],
        routes:[['合口营',5,1], ['东溪桥',8,4]]
      },
      武陵: {
        name:'九疑峒道',
        tactic:'叠岭间有两道林隙，步兵可翻山压向药村，骑兵沿右侧石道避开山林。',
        rows:[
          ' MMg....ggg',
          'MMgg.g..FFg',
          'M.gV.g..Fgg',
          'g.gFMMM.gg ',
          '..gFFMM.g  ',
          '.ggggMM.g  ',
          'gggMMgg.g  ',
          ' FgMM.K.g  ',
          '  gMM..gFg ',
          '  g....gFFg',
          ' g..gg.g.FF',
          'gg.FFFgg..g',
          'g..ggg....g',
          'g......gg.g',
          'ggg.....gg ',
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
      '#..g#..g.V..#',
      '#.C.#.....F.#',
      '#...###...F.#',
      '##...g..K...#',
      ' #.g.g..##..#',
      ' #......g...#',
      '##+#####+####',
      'g...ggg...ggg'
    ],
    roads:{
      长沙: {
        name:'耒水砾滩',
        tactic:'滩石把水道挤向西岸，先派步兵守住山营，骑兵循右岸长路进攻东门。',
        rows:[
          'gg..Fgg....gg',
          'g..gFFFg..ggg',
          'gg.ggFg...MMg',
          '~~b~~gggMMMM.',
          '~~b~~ggMMgK..',
          'gg.g~~~Mg....',
          'M..gg~~Mg.g.g',
          'MMggg~~gg.g.g',
          ' Mg..~~~g.V.g',
          ' Mg..g~~g...g',
          ' g....gggg..g',
          'gg.gFgg...ggg',
          'g...gg....gg ',
          'gg...g..Fgg  ',
          ' ggg..gggg   '
        ],
        routes:[['砾滩桥',2,3], ['马鞍营',10,4]]
      },
      豫章: {
        name:'铜山矿径',
        tactic:'铜岭下的驿村连通两处山径，骑兵走村外长道，步弓穿中岭直抵关下。',
        rows:[
          'gg....gg...gg',
          'FF.gK.MM....g',
          'gg.g..MMgg...',
          '...ggMMM..Fgg',
          'FFg..MMM..FFg',
          ' MFg.MMg.gFF ',
          ' MMg.gg....g ',
          '  MM.V..FF.g ',
          '  MMgg.FFF.g ',
          '   MM..gMMg.g',
          '  MMMg.gMM..g',
          '  g....gg.g.g',
          '  gg..ggg.g.g',
          '   gg.......g',
          '   gg...g..gg',
          '    gg.g..gg '
        ],
        routes:[['铜山脊',6,4], ['炉边村',5,7]]
      },
      零陵: {
        name:'舂陵折驿',
        tactic:'驿路穿过两重土垒，先派步兵扼住下口，骑兵可沿左侧谷地绕开上垒。',
        rows:[
          'gg.ggg...gg  ',
          '...FFg..g.g  ',
          '.ggFFg..g.g  ',
          '.ggg##+##### ',
          'g....g....ggg',
          'g.g..FFg..ggg',
          'F.gg.FFg.V.gg',
          '###.####.###g',
          'ggg...g.....g',
          'g....g..KF..g',
          'gg..gF...Fgg ',
          ' g.FFFgg..g  ',
          'gg...gg..gg  ',
          'g..g..g..g   ',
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
      '#..K...gF....##',
      '#.g..#.....V..#',
      '#.g..#.C....g.#',
      '#..###...###g.#',
      '#.......K.....#',
      '#g.FF.g...FF..#',
      '#.............#',
      '####+#####+####',
      'gggg........ggg'
    ],
    roads:{
      柴桑: {
        name:'赣口回澜',
        tactic:'赣江把左岸分成狭长两段，步兵可从中桥换岸，骑兵从右侧芦村抢占城门。',
        rows:[
          'g...g~~g....ggg',
          'g.g.g~~ggg..K.g',
          'ggF.g~~FFF.g...',
          'gFF..~~gFg...gg',
          'g..gg~~gg..gg~g',
          '...g.bb...g~~~g',
          'K.g..~~gggg~~gg',
          'g.ggg~~~gg...Vg',
          'g...gg~~~gg...g',
          'g.F.gg~~~ggFF.g',
          'g.F.gg~ffg.FF.g',
          'g.g.gg~~~g...gg',
          'gg...g~~gg...gg',
          ' gg..ggg....gg ',
          '  ggg...g..g.g ',
          '   gg.g.....gg ',
          '    gggg...gg  '
        ],
        routes:[['赣口中桥',6,5], ['芦村',13,7]]
      },
      桂阳: {
        name:'西山樟道',
        tactic:'樟林夹住两条山道，骑兵绕行谷地，步弓可从村后越过石脊争夺东营。',
        rows:[
          ' gg....g.g..ggg',
          ' g..FFgF.FFg..g',
          'gg..FFgF..g.ggg',
          'g.Fg..gFg.gK.gM',
          'g.FF..gggMMM.MM',
          '..FF.gFgMMMM.g ',
          'gg...VFgMMMg.g ',
          'Fg..ggF.gggg.g ',
          'FFg....FFg...g ',
          ' Fg...FFFgg..g ',
          ' FFg..gFg..gg  ',
          ' gFg..gg...gg  ',
          'gg........g    ',
          'g..Fg..gg.gg   ',
          'gg.Fg.g....g   ',
          'gggg..g..ggg   '
        ],
        routes:[['樟林村',5,6], ['石脊营',11,3]]
      }
    }
  }
};
