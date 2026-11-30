# 大模型官方 API 价格

> **已迁移。** 本项目已并入 [AI 年鉴](https://github.com/LynShen-Team/ai-almanac)（`prices/` 目录），网站 https://lynshen-team.github.io/ai-almanac/prices/zh/ 。本仓库已归档，不再更新。

收录 Anthropic、OpenAI、Google、xAI、Mistral、DeepSeek、阿里云（通义千问）、字节跳动（豆包）、智谱（GLM）、
月之暗面（Kimi）、MiniMax、阶跃星辰等厂商的大模型官方 API 价格，以及云平台和路由平台（亚马逊 Bedrock、阿里云、腾讯云、
OpenRouter、硅基流动等）的参考价，开放数据，每个价格都附来源。

**网站：** https://lynshen-team.github.io/llm-pricebook/zh/ · **English:** [README.md](README.md)

- 价格只取自厂商自己的价格页或文档，每个模型都记着来源网址和最后核对日期。
- 价格保留厂商公布的原币种：海外厂商多为美元，国内厂商为人民币。换算价单独放一个字段，并写明汇率和日期。
- 定时任务每天读一遍各家官方价格页。页面有变化就开一个 issue 把改动给人看，不会自己改价格。

## 使用数据

| 文件 | 固定网址 |
|---|---|
| JSON（全部模型） | `https://lynshen-team.github.io/llm-pricebook/v1/models.json` |
| CSV（每行一条价格） | `https://lynshen-team.github.io/llm-pricebook/v1/models.csv` |
| `models.json` 的 JSON Schema | `https://lynshen-team.github.io/llm-pricebook/v1/models.schema.json` |
| 源文件的 JSON Schema | `https://lynshen-team.github.io/llm-pricebook/v1/provider.schema.json` |
| 平台参考价（JSON） | `https://lynshen-team.github.io/llm-pricebook/v1/offers.json` |
| 平台参考价（CSV） | `https://lynshen-team.github.io/llm-pricebook/v1/offers.csv` |
| `offers.json` 的 JSON Schema | `https://lynshen-team.github.io/llm-pricebook/v1/offers.schema.json` |
| 和 models.dev 同格式的导出 | `https://lynshen-team.github.io/llm-pricebook/v1/models-dev.json` |

- `models.json` 只放厂商自己的官方价。
- `offers.json` 放云平台和路由平台为别家模型公布的价格，每条用 `canonical`（厂商/模型 id）对应到 `models.json` 里的模型。
  这些是参考价，取自各平台自己的价格页或价格接口；OpenRouter 和 DeepInfra 每 6 小时从官方价格接口自动同步一次。
- `models-dev.json` 和 `https://models.dev/api.json` 结构相同（价格为美元，非美元价按 `fx` 汇率换算），用那个格式的工具可以直接读。

`v1` 路径下的结构不会做不兼容的改动；真要改会放到 `v2`，`v1` 继续保留。

```sh
curl -s https://lynshen-team.github.io/llm-pricebook/v1/models.json \
  | jq '.models[] | select(.id == "deepseek-flash") | .prices[0]'
```

```js
const data = await fetch('https://lynshen-team.github.io/llm-pricebook/v1/models.json').then((r) => r.json());
const model = data.models.find((m) => m.provider === 'deepseek' && (m.id === id || m.aliases.includes(id)));
const p = model.prices[0]; // 主价格：标准档、不分地区
const cost = (inputTokens * p.input + outputTokens * p.output) / 1e6; // 币种为 p.currency
```

字段说明见英文 README 的 “Shape of models.json” 一节和 [JSON Schema](schema/models.schema.json)。算费用时记住三条：

- `prices[0]` 一定是主价格（标准档、不分地区）。带 `when` 的行只在对应区间生效，比如输入超过 200K token。
- `null` 表示厂商不提供这一项；如果字段名出现在 `unverified` 里，表示应该有但官网上没找到，所以留空。
- 所有价格都是每百万 token；`cache_storage_per_hour` 是每百万 token 每小时。
- `prices` 里只放构建当天生效的价格（网站每天重建）。已公布、尚未生效的调价放在 `upcoming`，到 `from` 那天自动换上。

## 数据口径

- **收哪些模型：** 厂商通过自家 API 销售的文本生成模型，包括推理、编程和支持图片输入的模型。暂不收：向量、重排、
  图像和视频生成、语音、实时音频、微调和部署费用、内置工具费用，以及厂商代售的第三方模型。
- **收哪些价格：** 按量付费的公开价。输入、输出、缓存写入（默认时长和 1 小时）、缓存命中、长上下文分档、批处理等服务档位、
  地区差价、思考与非思考模式、闲时价。不收：商务折扣、免费额度、优惠券、税费。
- **币种：** 以官网标价为准。国内厂商公布人民币价的，记人民币；海外站另有美元价的，作为单独一行，标 `region: intl`。
- **换算：** 展示用的换算按欧洲央行参考汇率（经欧元交叉换算），汇率和日期写在 `fx` 和每个 `converted` 里。换算价不是官方价。
- **规格：** 上下文窗口、最大输出和能力取自厂商的模型文档；文档没写的就标「待核实」。

## 更正价格

1. 在 [`data/providers/`](data/providers/) 找到对应厂商的文件。
2. 改数值，把 `verified` 改成今天，确认 `sources.pricing` 指向能看到这个价格的官方页面。
3. 运行 `npm ci && npm run build`，构建时会按 schema 校验所有文件。
4. 提交 PR。

不想改 YAML 的话，可以[开一个 issue](https://github.com/LynShen-Team/llm-pricebook/issues/new?template=price-correction.yml)，
附上官网链接。来自代理商、聚合平台、博客或没有出处的截图的数字不能采用。完整格式见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 每天的检查怎么做

[`watch.yml`](.github/workflows/watch.yml) 每天运行一次：用无头浏览器打开每个 `pricing_pages` 网址，保留含数字的行，
和 [`watch/snapshots/`](watch/snapshots/) 里的快照比较。

- 页面变了：新快照推到 `watch/price-pages` 分支，同时开一个带 `price-change` 标签的 issue 显示差异。维护者核对官网，价格真变了就在这个分支上改数据，再通过 PR 合并。
- 页面读不到（被拦、改版、搬家）：开一个带 `fetch-failure` 标签的 issue 列出来；之后全部读到时它会自动关闭。

## 常见问题

**哪个模型最便宜？**
要看输入和输出各用多少 token。可以在网站上按输入价或输出价排序，或者切换币种跨厂商比较。一般聊天场景输出 token 占大头；
长文档、检索类场景更看输入价和缓存价。单次请求费用 = (输入 token × 输入价 + 输出 token × 输出价) ÷ 1,000,000。

**缓存价是什么？**
开启提示词缓存后，厂商会把你反复使用的提示词前缀（系统提示、文档、工具定义）存起来。之后的请求再用到这段内容时，
按更便宜的 `cache_read`（缓存命中价）计费，而不是完整的输入价。有的厂商第一次写入缓存要额外收费（`cache_write`，
更长时效的缓存是 `cache_write_long`，时长写在 `cache_write_long_ttl`），有的写入不收费，有的按小时收存储费。

**批处理、弹性、优先档是什么？**
批处理是一次提交大量请求、晚些（通常 24 小时内）拿结果，价格打折。弹性档更便宜，但响应更慢或不稳定。优先档更贵，
换来更快更稳的服务。它们在 `prices` 里各占一行，用 `tier` 区分。

**长上下文分档是什么意思？**
有的模型在提示词超过某个长度（比如 200K token）后，每个 token 的单价更高。这些价格是带 `when.input_tokens_gt` 的行，
主价格那一行带 `when.input_tokens_lte`。

**为什么国内模型显示人民币？**
因为官方价就是人民币。换算成美元等于造一个厂商从没公布过的数。需要粗略比较时，用网站上的币种切换或 `converted` 字段。

**这就是我实际要付的钱吗？**
这是公开的标价。实际账单可能因为税费、商务折扣、免费额度、促销、地区节点，或者 `verified` 日期之后价格变动而不同。
一切以厂商官网为准。

**少了某个模型，或者价格过时了。**
请开 issue 或 PR，附上官网链接。模型出现在厂商价格页上就收录，从价格页上撤下就删除。

**数据多新？**
每个模型都有 `verified` 日期。每天的检查会在一天内发现页面变化，但每次改数据前都有人核对。

**可以商用吗？**
可以。数据是 CC BY 4.0，代码是 MIT，见下方许可证。

## 许可证

- 数据（`data/` 以及生成的 `models.json`、`models.csv`）：[CC BY 4.0](DATA_LICENSE.md)。
- 代码（脚本、网站、工作流）：[MIT](LICENSE)。
- 网站里的第三方文件保留各自的许可证：厂商图标来自 LobeHub Icons（MIT，`site/icons/LICENSE.md`），Inter 和 DM Mono 字体（OFL，`site/src/fonts/`），两个改编自 React Bits 的组件（MIT + Commons Clause，`site/src/vendor/react-bits/LICENSE.md`）。

Made by LynShen-Team
