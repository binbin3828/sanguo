# 38 城战斗平衡复测

## 海岬与城防

[对照表](../../docs/战场分路设计.md#海岬与城防调整)使用同一组编成、出兵顺序和随机种子。解压[逐场记录](../../docs/战场平衡/海岬与城防对照.json.gz)可得到 1,864 对战局。`before` 来自 491064e，`after` 来自海岬与城防版。每行的 `from`、`to`、可选的 `flank`、`mode` 和 `seed` 可直接传给对应版本 [siege.mjs](./siege.mjs) 的 `simulate`，其他参数沿用默认值。

`win` 表示攻方获胜，`firstHit` 是任一方首次损兵的回合。`jam` 记录同一队在同一处外门或防区受堵的最长连续回合，`still` 是逐回合核对全军位置与兵力后额外记录的连续无变化回合数。旧版按城墙所在行划定内城，新版从城核向外搜索到防线，两版的 `enter`（入城回合）不宜直接比较。

## 四档守城与玩家自动作战

[守城 AI 实测](../../docs/战场平衡/守城AI实测.md)使用下列命令。直接核对归档时无需跑完整战局。生成演练与长局样本需要 Python 3，Windows 默认使用 `python`，其余系统使用 `python3`，可通过 `PYTHON` 指定路径。

```sh
node scripts/balance/siege-report.mjs --check
node --test scripts/test-siege-command.mjs scripts/test-siege-balance.mjs scripts/test-siege-commander.mjs
node scripts/balance/formations.mjs --check
```

从仓库根目录运行，先准备临时输出目录 `tmp`。参数依次为输出文件、难度、场景、来路范围、战斗种子和工作线程数。所有场景都调用游戏的自动作战与战斗结算判定。标准化样本只拦截战役归属结算，演练场景另核实真实战报。

```sh
node scripts/balance/siege-matrix.mjs tmp/main.json all even,advantage,weak,defense,lone,elite all 17 6
node scripts/balance/siege-matrix.mjs tmp/drill.json all practice all 1709 3
node scripts/balance/siege-matrix.mjs tmp/blind.json all even,advantage,elite solo 89471 4
node scripts/balance/campaign.mjs tmp/after all 6 3 180 paired
node scripts/balance/formations.mjs
```

- 难度可用 `all` 或逗号分隔的 `novice,standard,veteran,expert`。来路范围有全部 `all`、单路 `solo`、八座样本城的单路 `sample` 和海上出发的 `sea`。
- `even` 为均势，`advantage` 为攻方每将 1,500 兵，`weak` 为攻方 950 对守方 1,400，`defense` 为玩家自动守城，`lone` 为守方只剩一将，`elite` 为五名满级骑将单路攻城，`practice` 由真实演练选将。`navy` 可额外复测偏水军的进攻阵容。
- 长局脚本按已存在的文件续跑。比较不同版本时请分开输出目录。原始对照使用调整前的布阵与行动规则，历史进行中战斗沿用这套行为。
- `formations.mjs` 重算静态地图中的开局和首次交战，保留逐城地形文字。网页可直接离线打开。
- 启动游戏服务后，将 `GAME_URL` 指向本机地址。已安装 Playwright 和 Chrome 的环境可以运行 `node scripts/smoke-baye2-siege.cjs` 和 `node scripts/smoke-baye2-quick.cjs`，检查手机交互与快算一致性。脚本使用一次性浏览器上下文。

## 第 52 轮历史样本

[逐路结果和压缩样本](../../docs/战场平衡/README.md)保留第 52 轮的固定样本，可从仓库根目录用 Node.js 22 或更新版本复核。真实武将演练另需 Python 3 标准库读取剧本 XML。

```sh
node scripts/balance/report.mjs --check
node --test scripts/test-siege-*.mjs scripts/test-front-practice.mjs scripts/test-battle-march.mjs
```

第一条命令解压逐场记录，核对场数、唯一性、每一编成和种子的 108 条来路、双方兵力和编成配对、合围主副顺序、结算范围以及重新生成的报告。第二条用当前游戏代码实际执行定向战斗、真实剧本演练与行军测试。

## 重新跑全量

从第 51 轮提取战斗模块，用相同脚本测量旧版与当前版本。所有输出先保存在独立临时目录，无需切换工作区。模拟耗时与 CPU 核数有关，末尾可加并行工作线程数，如 `node scripts/balance/run.mjs "$results/quick.json" quick 4`。

```sh
results=$(mktemp -d)
mkdir -p "$results/previous/scripts/balance"
git archive 1614305148ddc0c43d03e838f0b930cbc6cd3859 src/game | tar -xf - -C "$results/previous"
cp scripts/balance/run.mjs scripts/balance/siege.mjs "$results/previous/scripts/balance/"
node "$results/previous/scripts/balance/run.mjs" "$results/base.json" full
node scripts/balance/run.mjs "$results/final-full.json" full
node scripts/balance/run.mjs "$results/verify.json" verify
node scripts/balance/run.mjs "$results/final-levels.json" levels
node scripts/balance/run.mjs "$results/blind.json" blind
PRACTICE_JSON="$results/practice-final.json" node scripts/test-front-practice.mjs
node scripts/scrolls/gate-audit.mjs --json > "$results/gates-final.json"
node scripts/balance/report.mjs "$results" "$results/report"
node scripts/balance/report.mjs --check "$results/report"
echo "$results/report"
```

输出目录是报告命令的第二个参数。省略时会更新仓库中的 `docs/战场平衡`。原始数据文件是 gzip 压缩的 UTF-8 JSON，键名为 `base`、`full`、`verify`、`levels`、`blind`、`practice`、`gates`。模拟进程按固定任务编号排序，报告只接受完整结果。

## 对照口径

| 运行方式 | 场数 | 用途 |
| --- | ---: | --- |
| quick | 216 | 每路两种视角各一场，排查错误 |
| control | 864 | 只跑同阵容的四个种子 |
| full | 7,162 | 同阵 864、单方偏重六类兵种 5,184、攻方增兵 432、双方满编 432、双路合围 250 |
| verify | 7,162 | 更换全部种子，同时交换合围主副军，用于独立复核 |
| blind | 864 | 定版后用 101701、110319、120311、130201 四个新种子复核同阵，未用于选取参数 |
| levels | 5,184 | 1、7、12 级同阵和 7 级多玄兵 2,160 场，7 级单将替换及其对照 3,024 场 |

- `full` 用 1709、3989、6011、8231，`verify` 用 51257、51971、53683、55991。同阵取全部四个，其余组取各自前两个。合围两次复测同时改变顺序和种子，不能把结果差异单独归因于顺序。等级测试用 51257、51971，单将测试用 80651、81233。
- `attack` 表示玩家委派进攻，`defend` 表示玩家委派防守。电脑执行对侧行动。两种视角的 `win=1` 都代表攻方获胜。单路从出征邻接表逐路核对，按出发城和目标城区分方向。
- `fixture` 从真实的出征、守城布阵入口创建战斗，首日天气和预报为晴。之后执行 `createBattleRun` 的每条命令，包含移动、技能、反击、城池恢复、粮草和时限判定。模拟仅在结算大地图前截取胜负。默认演练另从四个真实剧本选将，完整结算并检查存档隔离。
- `reach` 和 `enter` 为回合末首次靠近外围门或进入城内的回合，0 表示未观测到。进城指越过外墙，胜利仍须按游戏规则判定。`firstHit` 为回合末首次观测到兵力低于开场的回合。
- `stall` 为同一外门最长连续后排待机回合，`blocked` 为各外门等待回合数之和。只有同一武将没有合法前进格，而且移除友军后可以前进，才计入 `jam`、`innerJam` 或 `fieldJam`，分别记录外门、内门和城外关口最长连续受阻回合。移动与伤害观察不写入战斗状态。
- `wadingLoss` 与 `aboardLoss` 记录攻军在水格受到的直接伤害，按涉水与行舟分开。数值为累计伤兵，未减去后来治疗的兵力。空场审计以实际可移动的地格为准，逐个验证六个出兵位。
- 同一条路只有 24 场同阵复测，建议同时看 112 场混编表现、具体编成和关口状况。不同路线共享随机种子，不能把重复样本当作独立玩家对局。

## 定位一场战斗

```sh
node --input-type=module -e "
  import {simulate} from './scripts/balance/siege.mjs';
  console.log(simulate({from:'许昌', to:'洛阳', mode:'defend', seed:3989},
    (day,battle)=>console.log(day,battle.units.map(u=>[u.id,u.x,u.y,u.troops]))));
"
```

在开发服务与 Chrome 可用时，可再跑 `CROWN=1 FULL=1 VERIFY=1 MONTHS=24 node scripts/smoke-baye2-campaign.cjs`，逐场比较正式剧本的自动指令与快算。指定 `SCENARIO=2 MONTHS=180` 可单独跟踪赤壁剧本至统一或上限。

## 第 56 轮长局

在仓库根目录用 `node scripts/balance/campaign-report.mjs --check` 解压[验收数据](../../docs/天下难度/README.md)，核对种子配对、月份、胜负、战斗数、恢复次数、延长推演节点、汇总 JSON 和 Markdown 分表。此检查无需浏览器。

实际复跑用 Node.js、Python 3 和 Git，浏览器检查还需 Chrome、Playwright 和在 8080 端口提供当前工作区的静态服务。下例使用新的输出目录。一次运行中断可以用相同命令恢复，程序仅跳过参数相符且有末次节点的文件。修改引擎或脚本后请换目录，避免混合两个版本的数据。

```sh
R=test-results/replay56
mkdir -p "$R/v55"
git archive f251077 src/game src/jade data/dat.xml scripts/real-catalog.mjs scripts/balance | tar -xf - -C "$R/v55"
cp scripts/balance/campaign.mjs "$R/v55/scripts/balance/"
node "$R/v55/scripts/balance/campaign.mjs" "$R/base" standard 30 5 180
node scripts/verify-difficulty-migration.mjs "$R/v55" "$R/migration.json"

node scripts/balance/campaign.mjs "$R/final" all 30 8 180
node scripts/balance/campaign.mjs "$R/extend" all 30 9 360 paired "$R/final"
node scripts/balance/campaign.mjs "$R/flank" standard 6 3 240 concentrate
node scripts/balance/campaign.mjs "$R/central" all 6 4 240 central
node scripts/balance/campaign.mjs "$R/muster" all 6 4 240 muster
node scripts/balance/campaign.mjs "$R/island" all 30 6 180 shelter
for seed in 20261218 56 52053
do
  MONTHS=24 SEED=$seed node scripts/balance/defense.mjs || exit 1
done > "$R/defense56.log"
PRACTICE_JSON="$R/fronts.json" node --test scripts/test-*.mjs
node scripts/balance/paths.mjs "$R/arms.json.gz" all 8
cmp "$R/arms.json.gz" docs/武将流派/第55轮配兵对照.json.gz

SCREEN="$R/ui" node scripts/smoke-baye2-difficulty.cjs
CROWN=1 FULL=1 VERIFY=1 MONTHS=24 node scripts/smoke-baye2-campaign.cjs > "$R/campaign56.log"
CROWN=1 WIN=1 FULL=1 VERIFY=1 MONTHS=180 SCENARIO=2 node scripts/smoke-baye2-campaign.cjs >> "$R/campaign56.log"
node scripts/balance/campaign-report.mjs "$R" "$R/report"
```

- 参数依次是输出目录、难度、种子数量、并行数、月数上限、打法组、可选的前期记录目录。难度可用 `all` 或逗号分隔的 `novice,standard,veteran,expert`，并行数 1–10。仅补测某一档时可直接读逐局 JSON。完整汇总按本轮规定的样本组合校验。
- `paired` 按三位君主与两种打法轮换。延长运行从相同种子重放，限第 180 月未决局，到 360 月或提前结局。逐项比对 24、120、180 月的城数、人数、粮食、等级、势力分布和发现记录。遇到同月多封国书，每答复一封后重查下一封的合法性。
- `concentrate` 集中调兵，`central` 限 198 年曹操，`muster` 增加整备期、招降和按剩余额度征兵，`shelter` 只取原 208、225 年公孙康的审慎样本，首年可议和时签停战。每种打法用独立目录。
- `long` 来自调整前的历史实测。未提供该目录时，汇总工具从已归档的第 56 轮记录读取初测，保留原对照。最后一城的修正前记录也从归档读取，单独比较同一场战局。第 55 轮标准档由历史代码另跑。切勿把当版引擎的运行结果标为旧版。
- `aiIdle` 从上次 AI 发出出征令算起，含首次发令之前的月份。进驻空城也算出征。战斗按双方有兵有粮且实际结算统计。`recurring` 限同一君主、同一出发城、同一目标及守方，三个月内重复战败。`regained` 以第一次净失城前的城数为准，直至恢复才开启下一段。初测没有使用这个改进口径，故不横比该项。
