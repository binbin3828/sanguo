import { prepareOfficer } from './Cultivation.js';
import { CITY_POSITIONS, WORLD_MAP_POSITIONS } from './MapData.js';
import { relicRank } from './Relics.js';

const children = (element, tag) => [...element.children].filter(child => child.tagName === tag);
const first = (element, tag) => children(element, tag)[0];
const number = (element, attribute, fallback = 0) => Number(element.getAttribute(attribute) ?? fallback);

export async function loadCatalog() {
  const response = await fetch('./data/dat.xml');
  if (!response.ok) throw new Error(`剧本数据加载失败：HTTP ${response.status}`);
  const document = new DOMParser().parseFromString(await response.text(), 'application/xml');
  if (document.querySelector('parsererror')) throw new Error('剧本 XML 格式错误');
  const patch = first(document.documentElement, 'patch');
  if (!patch) throw new Error('剧本数据缺少 patch 节点');
  const goods = children(first(patch, '道具清单'), '道具').map(node => ({
    name: node.getAttribute('名称'), type: node.getAttribute('类型') || '装备',
    force: number(node, '加武力'), intelligence: number(node, '加智力'), leadership: number(node, '加统率'),
    speed: number(node, '加速度'), armyType: node.getAttribute('变兵种') || '',
    description: node.getAttribute('描述') || ''
  }));
  const goodsByName = new Map(goods.map(good => [good.name, good]));

  const names = children(first(patch, '城池清单'), '城池').map(node => node.getAttribute('名称'));
  const initialGeneralTroops = 100;
  const scenarios = children(first(patch, '时期清单'), '时期').map((period, index) => {
    const personIds = new Set();
    const readGeneral = (person, cityId, fallbackId) => {
      const id = person.getAttribute('编号') || fallbackId;
      if (personIds.has(id)) throw new Error(`剧本 ${index + 1} 的武将编号重复：${id}`);
      personIds.add(id);
      const equipmentNames = [1, 2].map(slot => person.getAttribute(`道具${slot}`)).filter(Boolean);
      for (const itemName of equipmentNames) if (!goodsByName.has(itemName)) throw new Error(`未知武将道具：${itemName}`);
      const owner = person.getAttribute('归属') || null;
      return prepareOfficer({
        id, name: person.getAttribute('名称'), owner, status: owner ? 'active' : 'free', formerOwner: null, cityId,
        force: number(person, '武力', 50) - equipmentNames.reduce((sum, name) => sum + goodsByName.get(name).force, 0),
        intelligence: number(person, '智力', 50) - equipmentNames.reduce((sum, name) => sum + goodsByName.get(name).intelligence, 0),
        level: number(person, '等级', 1), troops: 0, stamina: 100, ...(owner ? {} : { searchTroops: 100 }),
        loyalty: number(person, '忠诚', 0), character: number(person, '性格', 0), age: number(person, '年龄'),
        armsType: person.getAttribute('兵种') || '步兵',
        specialty: person.getAttribute('专长') || '', patron: person.getAttribute('伯乐') || '',
        equipment: equipmentNames.map((name, slot) => ({ id: `${index}:g:${id.replace('-', ':')}:${slot}`, name }))
      });
    };
    const configuredCities = new Map(children(first(period, '城池清单'), '城池')
      .map(city => [city.getAttribute('名称'), city]));
    const cities = names.map((name, id) => {
      const node = configuredCities.get(name);
      if (!node) throw new Error(`剧本 ${index + 1} 缺少城池：${name}`);
      const owner = node.getAttribute('归属') || null;
      const people = first(node, '城中人物');
      const generals = people ? children(people, '人物').map((person, personIndex) =>
        readGeneral(person, id, `${id}-${personIndex}`)) : [];
      const hiddenItems = first(node, '城中道具');
      const inquiries = [];
      const items = hiddenItems ? children(hiddenItems, '道具').map((item, itemIndex) => {
        const itemName = item.getAttribute('名称');
        if (!goodsByName.has(itemName)) throw new Error(`未知城池道具：${itemName}`);
        const treasure = { id: `${index}:c:${id}:${itemIndex}`, name: itemName, found: number(item, '已发现') === 1,
          patron: item.getAttribute('伯乐') || '' };
        if (number(item, '开局线索') === 1) {
          if (!owner || treasure.found || relicRank[itemName] === '神器')
            throw new Error(`无效的开局宝物线索：${name} · ${itemName}`);
          inquiries.push({ kind: 'treasure', id: treasure.id, name: itemName, owner, progress: 0 });
        }
        return treasure;
      }) : [];
      const ownedGenerals = owner ? generals.filter(general => general.owner === owner).length : 0;
      const startingTroops = initialGeneralTroops * ownedGenerals;
      return {
        id, name, owner, governor: node.getAttribute('太守') || '',
        farming: number(node, '农业'), farmingLimit: number(node, '农业上限', 5000),
        commerce: number(node, '商业'), commerceLimit: number(node, '商业上限', 5000),
        population: number(node, '人口'), populationLimit: number(node, '人口上限', 200000),
        loyalty: number(node, '民忠', 50), money: number(node, '金钱'),
        food: number(node, '粮食'), disaster: number(node, '防灾', 50),
        troops: number(node, '后备兵力') + startingTroops, initialGeneralTroops,
        generals, items, acted: false, ...(inquiries.length ? { inquiries } : {})
      };
    });
    const rulers = [...new Set(cities.map(city => city.owner).filter(Boolean))];
    const future = first(period, '后续人物');
    const arrivals = future ? children(future, '人物').map(person => {
      const cityId = names.indexOf(person.getAttribute('出生地'));
      return { year: number(person, '成年'), cityId, general: readGeneral(person, cityId) };
    }) : [];
    return { id: index, year: number(period, '起始年'), cities, rulers, arrivals };
  });

  const missingPositions = names.filter(name => !CITY_POSITIONS[name] || !WORLD_MAP_POSITIONS[name]);
  if (missingPositions.length) throw new Error(`缺少城市地图坐标：${missingPositions.join('、')}`);
  return { names, scenarios, goods };
}
