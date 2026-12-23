// The camera always faces the target. Plate numbers are quadrants in the
// respective city's exterior atlas. Landmark coordinates are local to it.
export const eastFronts = {
  徐州: {
    name:'双阙秋城',
    court:[
      '#############',
      '#...........#',
      '#KK.........#',
      '#KK...C...V.#',
      '#........VV.#',
      '#...........#',
      '###+#####+###',
      '.............'
    ],
    roads:{
      濮阳:{
        name:'金穗粮道', barrier: '密林',plate:0,routes:[['麦陇营',3,6],['东驰道',8,4]],
        tactic:'西侧麦陇营可容六队，粮道从营前分岔。东面小庄便于步军驻守，骑兵可循麦田并排抢东门。',
        rows:[
          '.............',
          ' Fggggggggg..',
          '  Fggggggg.. ',
          ' g.ggggg..gg ',
          'g.ggggg..ggg ',
          '.gKKKgg.ggggg',
          '.gKKKg.ggggg ',
          'g.g.g..gggggF',
          ' g...gggggggg',
          ' gg.ggggggVVg',
          'ggg.ggggggVgg',
          'gg...gggggggg',
          ' gggggggggggg',
          ' gggggggggg  ',
          ' gggggggggg  ',
          '  ggggggggg  ',
          '  gggggggg   '
        ]
      },
      北海:{
        name:'丹枫夹道', barrier: '绝壁',plate:1,routes:[['石脊口',3,5],['红枫径',10,5]],
        tactic:'从三格前营出发，沿西谷可并排两队进石脊口。红枫径窄而曲折，可借林木先抢东门。',
        rows:[
          '.............',
          ' Fg..ggggggFF',
          ' FMM.gM MgFF ',
          ' FFF.gMM FFF ',
          'M F..gFFFFF. ',
          'MMF..F FFF.F ',
          ' MM..gFFFFF.F',
          'gFg.gMMM Mg.F',
          'FF..g MMMM.g ',
          'FF..gggMMM.g ',
          ' Mg..ggggg.g ',
          ' MggKKggggggg',
          'gggggKggggggg',
          'gggggggggggg ',
          'g gggggggggg ',
          '  ggggggggggM',
          '  ggggggggg  '
        ]
      },
      小沛:{
        name:'泗水连洲', barrier: '密林',plate:2,routes:[['柳津桥',3,8],['北汊桥',9,4]],
        tactic:'从柳津桥登洲，先据亭旁的村舍，再沿河洲转到北汊桥。水军可由西汊逼近西门。',
        rows:[
          '.............',
          ' gggggggg.g  ',
          ' gggggggg.ggg',
          'gggg~~~~~b~~~',
          '~~~~~~~~~b~~~',
          '~~~~gg...gggg',
          'ggg...V...gg~',
          'gggbggggg~~~~',
          '~~~b~~~~~~~~~',
          '~~~b~~~~~gggg',
          'ggg.ggggggggg',
          ' gg.ggggggg  ',
          ' gggggggggg  ',
          'ggggggggggg  ',
          '  ggggggggggg',
          '  gggggggg   ',
          ' ggggggggggg '
        ]
      },
      下邳:{
        name:'柳港村渡', barrier: '密林',plate:3,routes:[['横港桥',6,7],['汀步浅滩',7,3]],
        tactic:'西岸的村落沿柳港曲折延伸，可掩护横港桥。东岸错列的四格营寨控制运河大道，水军能从汀步换岸。',
        rows:[
          '.............',
          ' ggggggggggg ',
          '  gggg~ggggF ',
          ' FgVggffgggF ',
          'gggVgg~~gFFgg',
          'gVVVgg~~gF ~g',
          'gVggg~~ggg~~~',
          ' ggF.bb.ggg~~',
          ' gVFg~~gggggg',
          ' gVgg~~~gggg ',
          'ggggg~~~gKKg ',
          'ggggg~~~ggKK ',
          'ggggg~~~ggggg',
          'ggggg~~~ggggg',
          '  gggg~~gggg ',
          '  gggg~~gggg ',
          ' ggggg~~gggg '
        ]
      }
    }
  },
  濮阳:{
    name:'双渡争城',court:[
      '###########',
      '#.....KK..#',
      '#......K..#',
      '#...C.....+',
      '#........#.',
      '#........#.',
      '####+#####.',
      '  gg.gggg..',
    ],
    roads:{
      邺:{
        name:'夹堤两津', barrier: '密林',plate:0,routes:[['东引桥',8,8],['堤中营',5,6]],
        tactic:'东桥登堤后，五格大营朝西桥留出一处缺口。前队由西桥出堤，后队可在营中轮换。',
        rows:[
          ' ggg.gggggg',
          ' gg.gggggg ',
          'ggg.gggggg ',
          '~~~b~~~~~~~',
          '~~~b~~~~~~~',
          'ggg.gKKgggg',
          ' gggKKKggg ',
          'gggggggg.gg',
          '~~~~~~~~b~~',
          '~~~~~~~~b~~',
          'gggggggg.gg',
          ' gVVggggggg',
          ' ggVggggggg',
          ' gggggggg  ',
          '  ggggggg  ',
          ' ggggggggg '
        ]
      },
      徐州:{
        name:'桑陌四里', barrier: '密林',plate:1,routes:[['桑里',3,5],['东官道',9,6]],
        tactic:'四处村落沿桑林大小错落，步卒可以逐村推进。东官道避开密林，快骑可绕到侧门外。',
        rows:[
          'gggg.gggggg',
          ' Fg.gF FgF ',
          ' Fgg.gFVFg.',
          ' FFFg.gV.g.',
          'FFFVg.ggg.g',
          'FFVV.gFFg.F',
          'F g.ggVVg.F',
          'FFgg.ggg.g ',
          'FgVgg.gg.gF',
          'ggVV.ggg.gg',
          ' gggggggggg',
          ' gggggggg  ',
          ' gggggggg  ',
          '  ggggggg  ',
          ' ggggggggg '
        ]
      },
      许昌:{
        name:'断岭辎营', barrier: '绝壁',plate:2,routes:[['断岭口',6,5],['辎车营',8,3]],
        tactic:'西村背靠山岭，可两队前后接应。沿断岭口纵队穿过，或上东坡辎车营进逼侧门。',
        rows:[
          ' ggg.ggggg ',
          ' gg.gggggg ',
          'ggg.gFgKKg ',
          'MMgg..KKKgg',
          'gg MM.ggggF',
          'gggM M.gggg',
          'ggggg.gM Mg',
          ' gggg.gggM ',
          ' FVgg.gggg ',
          'ggVggggggg ',
          'ggggggggggg',
          ' gggggggggg',
          ' gggggggg  ',
          ' ggggggggg '
        ]
      },
      南皮:{
        name:'双渡争城', barrier: '密林',tactic:'西堤桥直对南门，东浅滩通向东门。岸边折角营能接应两路，过滩时要防守军反击。',
        rows:[
          '  ~~b~~~~f~',
          ' ~~~b~~~~f~',
          ' ~~~b~~~~f~',
          '  ~~b~~~~f ',
          '  gg.gggg. ',
          'Fggg.gKKg.g',
          ' gg.ggKggg.',
          ' ggggggggg ',
          'gggggggggg ',
          ' ggggggggg ',
          '  gggggggg ',
          ' ggggggggg ',
          '  ggggggggg',
          '  ggggggg  ',
        ],
        routes:[['西堤桥', 4, 1], ['东浅滩', 9, 2]]
      }
    }
  }
};
