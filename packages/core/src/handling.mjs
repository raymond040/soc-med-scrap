import {englishText} from './presentation.mjs';
export function handlingRecommendation(post){
 const original=post.latest.text||'',t=original+'\n'+englishText(post);
 const signalText=t.replace(/拒绝信息差|拒絕信息差|no more information gaps|注意的坑|pitfalls/gi,'');
 const result=(decision,reason)=>({decision,reason,basis:'Unvalidated title-only triage; not an action already taken',confidence:'limited_title_only'});
 const brand=/shopee|shoppe|虾皮|蝦皮|🦐|spx|shopeepay|spaylater/i.test(t);
 const stock=/\bspx\b/i.test(t)&&/0dte|options?|put\b|期权|美股|实盘|复盘|本金|7600|trading|stock.market|trading plan/i.test(t);
 if(stock)return result('no_cs_handling','SPX stock-market/trading content, not a courier complaint.');
 const negative=/被骗|诈骗|骗局|scam|fraud|complaint|rejected|投诉|申訴|申诉|坑|恶心|差评|不退款|不退|拒绝|拒絕|没收到|未收货|haven.t received|not received|won.t refund|refus|disgust|froze|freeze|冻结|掉包|不安全|unsafe|真够慢|really slow|don.t promise|做不到|玩不起|翻车|争议|客服.*无敌|lost over|赔|糟心|unfair|infringement|bad experience|what.s wrong|怎么了|我再也不用|never using|避雷|are you kidding|improve your delivery|提升.*效率|气死|氣死|找客服吵架|tak sampai|belum sampai|tidak sampai|tak dapat|belum dapat|tak terima|belum terima|tidak diterima|belum diterima|refund lambat|lambat sangat|kena tipu|tertipu|penipu|penipuan|hilang|rosak|teruk|kecewa|ditolak|tak balas|tak layan|salah barang|barang salah|tak refund|tidak refund|duit hilang|potong duit|kena caj|aduan|nak complain|nyesel|kesel|ga ngaruh|dibatalkan sepihak|gabisa|tidak bisa|ga bisa/i.test(signalText);
 const tutorial=/我来教你|我來教你|教你.*(?:客服|退款)|怎么投诉|怎样投诉|客服怎么找|how to complain|how do (?:you|i) contact|how to contact|four.*solutions|四种情况|自救tips|contact.*customer service|官方客服联系|客服联系方法|service scripts|客服话术|tips when/i.test(t);
 const firstPersonProblem=/我.*(?:被骗|退款|坑|退货|不再|没收|需要|求助)|求助|i (?:was|have|haven.t|am|really|need)|my (?:parcel|refund|account)|不退款的商家|not refund/i.test(t);
 const outside=/lazada|suzuka|renovation|装修|slimming|瘦身|bought a bed|买了床|paint job|油个漆/i.test(t)&&!brand;
 if(outside)return result('no_cs_handling','Other merchant/platform dispute; no Shopee/MY CS case is evident in the title.');
 if(tutorial&&negative&&!firstPersonProblem)return result('review_needed','Guidance mixed with a complaint/risk signal; inspect whether an individual case needs handling.');
 if(tutorial&&!firstPersonProblem)return result('no_cs_handling','General guidance/tutorial; no individual case requiring CS handling is evident.');
 if(negative&&brand)return result('needs_handling','Complaint, fraud or service-risk signal: validate the case, market and appropriate owner.');
 if(negative&&/shopee|spx/i.test(post.latest.query||''))return result('review_needed','Dissatisfaction is evident, but Shopee/SPX relevance is only from the search query; validate the source.');
 const help=/求助|帮忙|help|refund.*experience|退款.*经验|手机被掉包|争议|appeal|退货退款申诉/i.test(t);
 if(help&&/创业|entrepreneurs|开店|livestream|直播/i.test(t)&&!negative)return result('review_needed','Seller education/help request; confirm whether this is a support case or general advice.');
 if(help&&(brand||/shopee|spx/i.test(post.latest.query||'')))return result('needs_handling','Specific help/appeal request in Shopee/SPX context; validate and route.');
 if(!brand&&!negative&&/才懂的梗|\bmeme\b/i.test(t))return result('no_cs_handling','General meme content; no Shopee support problem is evident in the title.');
 const promo=/shopeepay.*money\+.*(?:增加额度|增加額度)|跨境.*[卖賣]家.*[送货貨]*日常|副业|part.?time|兼职|联盟|affiliate|佣金|commission|赚|省|saving|saves|福利|优惠|voucher|new.user|perks|开店|入驻|选品|advertising|广告|cross.border.*(?:diary|business)|跨境日记|订单|出单|做起来|business.*(?:off|better)|product selection|register|registration|发钱|giving out money|折扣|好平价|affordable|闪送|same.day|四个小时|4个小时|4天就|two hours|four hours|great find|挖到宝|sls.*process|物流服务流程|卖家.*app|seller center app|klik sini|beli sekarang|order sekarang|checkout sekarang|jom beli|link (?:di|kat|in) bio|ready stock|promosi|diskaun|harga murah|s\.shopee\.(?:com\.my|co\.id)|shp\.ee|wajib cuba|wajib try|racun/i.test(t);
 if(promo&&!negative)return result('no_cs_handling','Promotional, positive-shopping or seller-education content; no complaint is evident in the captured title.');
 if(!brand&&/ttpm/i.test(post.latest.query||''))return result('review_needed','Generic consumer/tribunal topic; Shopee relevance is not established.');
 return result('review_needed','Title is ambiguous or too short; inspect the post before deciding.');
}
export const handlingLabels={needs_handling:'Needs handling',no_cs_handling:'No CS handling suggested',review_needed:'Review needed'};
