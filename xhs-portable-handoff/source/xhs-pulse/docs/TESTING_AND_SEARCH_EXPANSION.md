# Testing evidence and expanded XHS search bank

## Bottom line

The initial verification tested processing code plus the existing Google Sheet integration. It did **not** execute native XHS searches. No original XHS block or CAPTCHA observation exists, and original success does not show XHS is accessible without authentication.

The expanded package now contains **716 unique candidate queries across 22 issue categories**. This is an executable plan export/configuration change, not a claim of 716 completed live searches, new posts, or improved recall. A bounded live access check, if conducted, is reported separately in the accompanying chat. No batch search runner or bypass was added.

## What was tested and how

| Layer | Method / actual evidence | What it does not establish |
|---|---|---|
| Original local suite | 56 assertion-based tests: URL canonicalization, multilingual risk, safety/legal cases, market uncertainty, historical baseline, duplicates, changed content, growth, timestamps, ingestion atomicity, locks, workflow/closure, issues, report security, CSV parsing and CLI persistence | Classification accuracy or full-platform recall |
| Error cases | Mocked 403, HTML-instead-of-JSON, business errors, repeated pagination cursors and page-limit exhaustion; importer rejects incomplete/error results | A real XHS 403/block |
| AI adapter | Mock responses verify explicit egress gate, exact evidence quotes, known IDs and no priority downgrade | Live model availability or semantic quality |
| Browser extension | Synthetic JavaScript context tests selected-text capture and rejection when no visible notes are captured | Installed Chrome extension or working current XHS DOM selectors |
| Actual Sheet integration | Real authorized export and two full cycles: 705 new baseline records, then 705 duplicates, zero new records and zero alert drafts | Whether the upstream job was healthy or found everything |
| Historical replay | 705 captured notes scored and manually spot-checked; false safety triggers from idioms corrected and regression-tested | Independently labeled accuracy, or recovery of the missing Forrest post |
| New expansion suite | Four additional tests cover every taxonomy phrase paired with Shopee, all standalone brands, unique IDs/queries, reproducibility with 32 legacy references, and actual CLI CSV/JSON plan export | Native XHS execution or search ranking behavior |

Latest run: **64 passed / 0 failed**. Full output: `TEST_REPORT.txt`. Run `node tests/run.mjs` from the project folder.

## Authentication and blocks

- Real Google Sheet reads used the already-authorized Google Workspace profile. No fresh user login was needed during the verified integration tests. An operator still needs authorized Sheet access in the deployment environment.
- Local ingestion, rules, reports and query generation require no XHS login.
- Original tests made no live XHS collection calls. Therefore **not blocked was not tested**, and XHS login requirements were unknown in those tests.
- User-interactive native XHS search may surface login, verification or access restrictions; inspect actual behavior and stop at any barrier. Do not provide passwords, OTPs or cookies in chat.
- Public web-index research for Chinese Shopee complaints did not establish representative XHS user vocabulary or usable complaint results. Phrases below are candidate language variants, not empirically validated search performance.

## Search design

No mandatory MY qualifier is added to broad queries. Keep cross-market and unknown-market notes for review rather than assume they are Malaysia cases. Search strings are literal space-separated phrases, **not guaranteed Boolean AND**; record the sort/filter/account and time actually used.

- Baseline: `Shopee`, `虾皮`, `蝦皮`.
- For **every** English, simplified Chinese and traditional Chinese phrase: `Shopee <phrase>`.
- Additional Chinese alias combinations: `虾皮 <simplified phrase>` and `蝦皮 <traditional phrase>`.
- Retains the 32 prior local/MY/Malay/SPX/owned-account checks; `legacy_id` preserves their former references.
- Chinese variants are hand-authored common candidate expressions, not automatic character conversion or proven XHS frequency. No finite dictionary covers all slang, typos, images, euphemisms or novel issues.
- Expanding search vocabulary does not automatically expand risk-classification rules. Existing risk rules stay unchanged; legal/safety priority remains independently evaluated. Broad account/payment/technical terms are discovery inputs, not confirmed complaints.

## Category examples

| Category | English examples | Chinese examples |
| Return / refund | return, refund, return refund | 退货、退款、退货退款、退货被拒、退貨、退款被拒絕 |
| Logistics / tracking | logistics, tracking stuck, parcel lost | 物流、物流不更新、包裹丢了、包裹不见、物流不更新、包裹遺失 |
| Delivery / courier | delivery, late delivery, not delivered | 配送、延迟送货、没收到货、显示签收没收到、配送延遲、未收到貨 |
| Payment / charges | payment, payment failed, double charged | 付款、支付失败、重复扣款、扣钱没订单、付款失敗、重複扣款 |
| Scam / fraud | scam, scammer, fraud | 诈骗、骗局、被骗、骗子、詐騙、騙局 |
| Account / access | account, account suspended, account banned | 账号、封号、账号冻结、账号被封、帳號、停權 |
| Wrong / damaged / defective goods | wrong item, missing item, empty parcel | 发错货、少件、空包裹、坏了、寄錯商品、缺件 |
| Authenticity / counterfeit | counterfeit, fake product, not authentic | 假货、山寨、不是正品、冒牌、假貨、非正品 |
| Customer service / escalation | customer service, complaint, no response | 客服、投诉、不回复、没人处理、客服、投訴 |
| Orders / cancellation | order cancelled, cannot cancel, order stuck | 订单取消、不能取消、订单异常、卖家取消、訂單取消、無法取消 |
| Seller conduct / disputes | seller problem, seller blocked me, seller not shipping | 卖家、卖家拉黑、卖家不发货、卖家纠纷、賣家、賣家封鎖 |
| Vouchers / promotions / pricing | voucher not working, voucher disappeared, cashback missing | 优惠券不能用、优惠券不见、返现不到账、虚假促销、優惠券無法使用、回饋未入帳 |
| Wallet / coins / balance | ShopeePay frozen, wallet balance missing, withdrawal failed | 钱包冻结、余额不见、提现失败、金币不见、錢包凍結、餘額不見 |
| SPayLater / credit / debt | SPayLater, SPayLater late fee, SPayLater wrong bill | 先买后付、逾期费、账单错误、催收、先買後付、逾期費 |
| Seller payout / settlement | seller payout, settlement delayed, funds withheld | 卖家回款、结算延迟、扣押货款、卖家提现、賣家撥款、延遲結算 |
| Seller fees / penalties / appeals | seller fees, unfair penalty, appeal rejected | 手续费、乱罚款、申诉被拒、商品下架、手續費、不合理罰款 |
| Return pickup / drop off | return pickup, return shipping fee, drop off rejected | 退货取件、退货运费、退货点拒收、退货面单、退貨取件、退貨運費 |
| Privacy / security | privacy, data leak, personal information exposed | 隐私、资料泄露、个人信息泄露、地址泄露、隱私、資料外洩 |
| Product safety / injury | caught fire, electric shock, injury | 起火、漏电、触电、受伤、起火、觸電 |
| Legal / regulator / public escalation | TTPM, KPDN, tribunal | 报警、报案、消费者投诉、消费者仲裁、報警、報案 |
| App / checkout / technical | app crash, cannot checkout, app error | 闪退、无法下单、系统错误、订单不见、閃退、無法結帳 |
| Cross-border / customs / tax | customs, import tax, overseas shipping | 海关、关税、跨境、清关卡住、海關、關稅 |

## Operating recommendation

Use a small agreed core containing Shopee-only, broad complaints, return/refund, logistics/delivery, scam, safety and legal triggers; rotate the long tail. Do **not** run all 716 hourly or increase retries when blocked. First measure time per sweep, unique incremental notes, repeat overlap, manual complaint precision and known-sentinel hit rate under comparable settings. Log blocked/partial attempts explicitly. Do not report a platform capture rate without a defensible denominator.

Generate the full plan:

```sh
node scripts/build-queries.mjs
node src/cli.mjs plan --out data/search-plan
```

`search-matrix.csv` exports query ID, exact search, suggested cadence, owner role, surface, category, language, lane, legacy ID and caveat. It does not submit searches to XHS.


**Latest update:** See `docs/REDNOTE_MULTILINGUAL_UPDATE.md` in the package for all 15 exact requested seeds, 22-category Malay support, English-first ordering, and RedNote domain/content caveats. The search bank is not evidence of completed native searches.
