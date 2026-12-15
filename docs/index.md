---
# <https://vitepress.dev/reference/default-theme-home-page>

layout: home

hero:
  name: "笔记本"
  text: "笔记随查"
  tagline: 在线笔记显示 Docs
  actions:
    - theme: brand
      text: 行测申论笔记
      link: /base/目录

    - theme: brand
      text: 事业编
      link: /pis/目录

    - theme: brand
      text: 题目整理
      link: /whis

    - theme: alt
      text: 去计时
      link: /timer.html
      target: _blank
---

<FeatureGroup
  group-title="行测 & 申论模块"
  :features="[
    { icon: '🧩', title: '判断推理', details: '图形推理、逻辑推理、加强削弱、定义判断、类比推理', link: '/kaogong-doc/base/判断推理/' },
    { icon: '📖', title: '言语理解', details: '逻辑填空、中心理解、语句排序、语句填空、词语辨析积累', link: '/kaogong-doc/base/言语理解/' },
    { icon: '🔢', title: '数量关系', details: '数量关系相关知识点', link: '/kaogong-doc/base/数量关系/' },
    { icon: '📊', title: '资料分析', details: '资料分析的题型一级相关方法', link: '/kaogong-doc/base/资料分析/' },
    { icon: '✍️', title: '申论', details: '对策、做法概括、公文、大作文', link: '/kaogong-doc/base/申论/' },
    { icon: '📜', title: '常识积累', details: '常识积累模块', link: '/kaogong-doc/base/常识' },
    { icon: '🏛️', title: '政治理论', details: '政治理论模块', link: '/kaogong-doc/base/政治理论' },
  ]"
/>

<FeatureGroup
  group-title="公基 & 综测模块"
  :features="[
    { icon: '⚖️', title: '法律部分', details: '宪法、民法、行政法、刑法等法律', link: '/kaogong-doc/pis/法律部分/' },
    { icon: '🕮', title: '公文', details: '公文的辨析和使用', link: '/kaogong-doc/pis/公文' },
    { icon: '💸', title: '经济管理', details: '经济和管理相关知识', link: '/kaogong-doc/pis/经济管理' },
    { icon: '🖥️', title: '科技文化', details: '科技和文化相关知识', link: '/kaogong-doc/pis/科技文化' },
    { icon: '📝', title: '综测', details: '概括题、论证评价题', link: '/kaogong-doc/pis/综测科目' },
  ]"
/>
