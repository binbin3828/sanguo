# 战场画卷制作

[逐城来路与打法](../../docs/战场分路设计.md)列出 38 座城的战术说明和本地演练链接。这里制作其中 36 座内城和 100 条进攻来路。濮阳、徐州已有校准后的原画，继续走原有裁切流程。

## 重建与核对

游戏和常规测试可以直接使用仓库里的成品。要重新绘制，在仓库根目录准备 Node.js 22 或更新版本，并安装下面的离线绘图库。图册还需要系统安装中文字体，例如苹方或思源黑体。

```sh
npm install --no-save --package-lock=false @napi-rs/canvas@0.1.100
node scripts/scrolls/build.mjs
node scripts/scrolls/check.mjs
node scripts/scrolls/check-fronts.mjs
node scripts/scrolls/proofs.mjs
node --test scripts/test-*.mjs
```

- 单独调图可运行 `node scripts/scrolls/build.mjs 成都`。单城模式只改图片。改过格子后，最后要跑一次完整构建，全部成功才更新 [地形校验表](../../src/jade/battle/scrollIndex.js)。
- [原始图集](../../art/scrolls/)按[创作提示词](../../art/scrolls/prompts.json)制作。六张内城地表按两列三行编号，二十五张城外地表按两列两行编号，景物按四列四行编号，均从左至右、从上到下。不同地点各自占一幅地表。山石、树丛、民居和军营等小景可重复选用。
- [逐城配景](./designs.mjs)用目标城和出兵城指定画幅、树种、岩山、民居、军营与草花。不要用城市的遍历顺序替换这个对应关系。设计新来路时也要更新配景。
- [分片索引](./index.mjs)直接读取游戏地格。每格 80 × 58 像素，坐标从左上角开始。地表按草地边界混色，道路沿四邻格寻路，水系、实景和城墙各自按地格绘制。内城底图留出核心格，游戏运行时再叠加低檐小内城、占领框、守将与实际防御值。战场边缘的空格在运行时覆盖林崖。
- [成品](../../src/assets/jade/battle/scrolls/)按目标城编号分目录，内城为 `court.webp`，外场用出兵城编号。编号来自游戏的 `CITY_POSITIONS`。若调整城市顺序，需要一起重建。Android 只打包运行时资源，原始图集与六张校样留在项目里。
- [分层检查](./check.mjs)分别核对水域、桥、滩、门墙、山林、村营的中心像素，实际解码 WebP 后与离线重绘图逐格比较 9 × 9 采样区。[拼接检查](./check-fronts.mjs)遍历单路和所有不重复的双路组合，逐格比对合成前后的中心像素、场外遮罩与小径连通性。单独复查可用 `node scripts/scrolls/check.mjs --city=北海 --only=water,webp`。
- [图册](../../docs/战场画卷/)从交付的 WebP 读取。左列为内城，其余列为城外来路。来路少的城附有地标放大图。图册展示底画，实际可行走范围和加成请切到「天下战图 → 战术图」或进入游戏长按对应地格。
