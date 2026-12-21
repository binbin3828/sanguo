# 青绿绘卷界面

## 运行

在仓库根目录运行 `node server.js`，用浏览器打开 [游戏](http://127.0.0.1:8080/)。Web 端直接加载本地资源，不需要安装前端依赖。手机联调可在同一局域网设置 `HOST=0.0.0.0` 后启动，再访问终端输出的局域网地址。

[襄阳演练](http://127.0.0.1:8080/?battleMap=襄阳) 只在本机回环地址开放，直接在内存中建立战斗。关闭全图后可以试走、缩放、复位、施放计谋和接管自动作战。正常战局仍从剧本或存档进入。

## 政令对白

- 游戏在结算时生成政令记录。`src/jade/orderStories.js` 把每条记录依次转换为一组对白。批量操作也逐个出场，招降和求贤先邀请再答复，发现宝物后才展示实物。只读记录，不重新判定成败。
- `src/game/MonthAudience.js` 管理当场反馈、月末和军情回看。点画面或「继续」看下一幕，左箭头回看，连播可暂停。军情末页可查原文。征兵结束时保留分配入口。
- 旧档若只存有文字就直接展示原文。新增政令要同时核对即时结果、月末结算、军情回看三条路径，特别检查是否提前泄露结果。

## 地图和美术

- `src/jade/world.js` 负责天下地图的城池和触控，`worldMist.js` 负责气氛层。开启减少动态效果时保留地图交互。
- 战场沿用原有地形和战斗规则。`src/jade/battle/projection.js` 定义投影和反向拾取，`field.js` 负责 PixiJS 场景生命周期。地形、人物、范围和特效使用同一坐标系。每次进入战场只为参战人物组装纹理。
- 角色和道具用 `src/jade/folio.js` 对应图集，`art.js` 提供展示接口。新增人物请同时分配头像格和战场矩形，新增物品请分配道具格。[美术提示词](jade-imagegen.md) 随项目保留。
- 本地 PixiJS 8.23.0 使用 [MIT 许可](../src/assets/jade/vendor/PIXI-LICENSE.txt)。书法字体是 Ma Shan Zheng 的字形子集，见 [OFL 许可](../src/assets/fonts/Ma-Shan-Zheng-OFL.txt)。Android 打包脚本同时复制模块、字体和图集。

## 开发检查

在支持 ESM 的 Node.js 下运行以下命令。第一组核对剧本人物、物品和图集边界，第二组核对全城投影和两路合围，第三组核对人物对白与结算。

```sh
node --experimental-default-type=module scripts/test-jade-art.mjs
node --experimental-default-type=module scripts/test-jade-battle.mjs
node --experimental-default-type=module scripts/test-order-stories.mjs
```
