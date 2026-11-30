# RedNote / XHS: English-first multilingual search update

## Platform and content

RedNote and Xiaohongshu are names for the same platform, not evidence of two disjoint English/Chinese post collections. The observed https://www.rednote.com/ homepage uses English navigation and offers auto-translation, yet displays Chinese post titles. English interface language does not mean English-only authored content.

Search-result parity is **not established**: we have not compared the same queries on both domains under the same authenticated account, time, sort and filters. Do not assume identical rankings, features, permissions or exhaustive availability. Deduplicate matching note IDs across domains, but do not use that rule as proof that all content is available on both. Optional English/Chinese locale prefixes in RedNote discovery URLs are now accepted and tested.

Sources: https://www.rednote.com/ (direct browser inspection); https://www.bellingcat.com/resources/2026/04/20/xiaohongshu-rednote-open-source-guide/ (web research). Previous native XHS search was gated by “登录后查看搜索结果”; no CAPTCHA or ban was observed. RedNote homepage availability alone does not establish search availability. Any subsequent native-search check is reported in chat, not assumed successful here.

## Delivered configuration

**716 unique candidate searches; 22 issue categories; 15/15 exact requested keywords included.** English first, then Malay, then simplified Chinese and traditional Chinese. This is search-plan configuration/export, **not 716 searches executed**. All issue categories now have Malay candidate phrases as well as English and Chinese. The original 32 local references are retained.

The first 15 queries are the exact user list, in order. Shopee-only and the broader issue bank follow within the English phase. Brand and acronym names are not literally translated; related issue phrases supply language equivalents. `ttpm` and `SPX` alone are broad discovery queries, not proof of a Shopee complaint or Malaysia case. Keep compact spellings supplied by the user alongside spaced variants. Candidate Malay phrasing includes natural colloquial/code-switched forms and is not empirically validated vocabulary frequency.

| Phase | Candidate count | File |
|---|---:|---|
| en | 140 | `search-en.csv` |
| ms | 118 | `search-ms.csv` |
| zh_hans | 291 | `search-zh_hans.csv` |
| zh_hant | 167 | `search-zh_hant.csv` |

## Requested phrases and example equivalents

| Exact English/brand query | Malay variants | Chinese variants |
|---|---|---|
| Shopee Malaysia | Shopee Malaysia | Shopee 马来西亚; 虾皮 马来西亚; 蝦皮 馬來西亞 |
| Shopee MY | Shopee MY | Shopee 马来西亚 投诉; 蝦皮 馬來西亞 投訴 |
| Shopee scam | Shopee penipuan; Shopee kena tipu | Shopee 诈骗; Shopee 骗局; Shopee 被骗; Shopee 詐騙 |
| Shopee refund | Shopee bayaran balik; Shopee pemulangan wang | Shopee 退款; 蝦皮 退款 |
| Shopee seller | Shopee penjual | Shopee 卖家; Shopee 賣家 |
| Shopee delivery | Shopee penghantaran | Shopee 配送; Shopee 快递; Shopee 配送延遲 |
| Shopee customer service | Shopee khidmat pelanggan; Shopee servis pelanggan | Shopee 客服; 蝦皮 客服 |
| Shopee complaint | Shopee aduan | Shopee 投诉; Shopee 投訴 |
| Shopeepay | ShopeePay masalah; ShopeePay bayaran gagal | ShopeePay 付款失败; 虾皮支付; ShopeePay 付款失敗; 蝦皮支付 |
| SPX | SPX masalah; SPX aduan | SPX 物流; SPX 投诉; SPX 投訴 |
| SPX express | SPX penghantaran; SPX barang hilang | SPX 快递; SPX 包裹不见; SPX 快遞; SPX 包裹遺失 |
| Shopeekpdn | Shopee KPDN aduan | Shopee KPDN 投诉; Shopee KPDN 投訴 |
| Shopee escalation | Shopee aduan lanjut; Shopee aduan tidak selesai | Shopee 投诉升级; Shopee 投诉无果; Shopee 投訴升級 |
| Shopeemalaysia TTPM | Shopee Malaysia TTPM; Shopee tribunal tuntutan pengguna | Shopee 马来西亚 TTPM; Shopee 消费人仲裁庭; Shopee 馬來西亞 TTPM |
| ttpm | TTPM tuntutan pengguna | TTPM 消费人仲裁庭; TTPM 消費人仲裁庭 |

## Test results and operating limits

**64/64 local tests passed.** Added explicit checks for the 15 exact phrases in order; every requested Malay/Chinese variant; all 22 categories' Malay coverage; English → Malay → Chinese ordering; and localized RedNote note-URL deduplication. Existing live Sheet evidence remains 705 input on each of two verified cycles, with the repeat producing 705 duplicates and no new posts or alert drafts. No new native-search coverage or accuracy claim follows from these local tests.

The 716-query bank is a rotation library, not an instruction to run hundreds of requests. Begin with the requested English seeds and a small controlled pilot, recording actual domain, query, timestamp, sort, account label, result count and blocked/partial/completed status. Compare domains and languages on a bounded sample before choosing a larger schedule. Stop at authentication or access restrictions; do not bypass or automatically retry them. Search expansion does not itself expand the triage classifier or ensure Boolean matching/full recall.

Files: `search-matrix.csv` / `.json` (full ordered bank), `search-en.csv`, `search-ms.csv`, `search-zh_hans.csv`, `search-zh_hant.csv` (language phases). Project source: `config/issue-taxonomy.json`, `config/queries.json`, `scripts/build-queries.mjs`. No new XHS authentication credentials, external notifications or production scheduler were configured.
