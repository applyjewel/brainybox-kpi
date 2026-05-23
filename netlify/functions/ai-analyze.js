// netlify/functions/ai-analyze.js
// Proxies requests to Claude API — keeps API key secure on server side
// Set ANTHROPIC_API_KEY in Netlify environment variables

const https = require('https');

function httpsPost(options, body) {
  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve({ status: res.statusCode, body: data }));
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method not allowed' };
  }

  const SESSION_TOKEN = process.env.SESSION_TOKEN;
  const authHeader = event.headers['x-session-token'];
  if (!authHeader || authHeader !== SESSION_TOKEN) {
    return { statusCode: 401, body: JSON.stringify({ error: 'Unauthorized' }) };
  }

  const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
  if (!ANTHROPIC_API_KEY) {
    return { statusCode: 500, body: JSON.stringify({ error: 'ANTHROPIC_API_KEY not set in environment variables.' }) };
  }

  try {
    const { currentWeek, previousWeek, ads, products, stockAlerts } = JSON.parse(event.body || '{}');
    const M = currentWeek?.marketing || {};
    const S = currentWeek?.sales || {};

    const prevRevenue  = previousWeek?.sales?.rev    || 0;
    const prevOrders   = previousWeek?.sales?.totOrd || 0;
    const prevAdSpend  = previousWeek?.marketing?.spend || 0;
    const revGrowth    = prevRevenue  > 0 ? (((S.rev||0)  - prevRevenue)  / prevRevenue  * 100).toFixed(1) : null;
    const ordGrowth    = prevOrders   > 0 ? (((S.totOrd||0) - prevOrders) / prevOrders   * 100).toFixed(1) : null;
    const spendGrowth  = prevAdSpend  > 0 ? (((M.spend||0) - prevAdSpend) / prevAdSpend  * 100).toFixed(1) : null;

    const roas = M.spend > 0 ? ((S.revAds||0) / M.spend).toFixed(2) : 'N/A';
    const cpa  = S.ordAds > 0 ? Math.round((M.spend||0) / S.ordAds) : 0;
    const mthPct = S.mthTgt > 0 ? Math.round((S.mthAch||0) / S.mthTgt * 100) : 0;
    const expPcts = [25, 50, 75, 100];
    const expPct = expPcts[(S.wkNum||1) - 1];
    const fbPct = M.fbTgt > 0 ? Math.round((M.fbAct||0) / M.fbTgt * 100) : 100;
    const totalConvs = (S.waConv||0)+(S.fbConv||0)+(S.fbCmtConv||0)+(S.phConv||0)+(S.webConv||0);
    const totalConvOrd = (S.waConvOrd||0)+(S.fbConvOrd||0)+(S.fbCmtOrd||0)+(S.phConvOrd||0)+(S.webConvOrd||0);
    const overallCVR = totalConvs > 0 ? Math.round(totalConvOrd/totalConvs*100) : 0;
    const retPct = S.totCust > 0 ? Math.round((S.retCust||0)/S.totCust*100) : 0;
    const deliveryRate = S.totOrd > 0 ? Math.round((S.del||0)/S.totOrd*100) : 0;

    const adsSummary = (ads||[]).map(a => {
      const adRoas = a.sp > 0 ? (a.rv/a.sp).toFixed(1) : 'N/A';
      const adCpa  = a.or > 0 ? Math.round(a.sp/a.or) : 0;
      return `  - "${a.name}" | Spend: ৳${a.sp} | Impr: ${a.im} | Clicks: ${a.ck} | Orders: ${a.or} | Revenue: ৳${a.rv} | ROAS: ${adRoas}x | CPA: ৳${adCpa} | Status: ${a.st} | Note: ${a.nt||'none'}`;
    }).join('\n');

    const prodSummary = (products||[]).map(p =>
      `  - "${p.name}" | Units: ${p.units} | Rev: ৳${p.rev} | Performance: ${p.perf} | Stock: ${p.stock} | Reorder at: ${p.rl}`
    ).join('\n');

    const stockSummary = (stockAlerts||[]).map(s =>
      `  - "${s.name}" | Current: ${s.cur} units | Order: ${s.qty} units | Cost: ৳${s.cost} | Urgency: ${s.urg}`
    ).join('\n') || '  None';

    const prompt = `You are a world-class business analyst, digital marketing strategist, and e-commerce CEO advisor. You are analyzing weekly performance for BrainyBox — a kids' toys and gifts e-commerce business in Bangladesh (website: brainyboxbd.com, Facebook: BrainyBoxbd). The CEO is Jewel Rana, who runs a digital marketing agency alongside this business. He needs sharp, no-fluff insights he can act on immediately.

========= THIS WEEK: ${M.wlabel||'Current Week'} =========

REVENUE & ORDERS:
- Total Orders: ${S.totOrd||0} (Paid Ads: ${S.ordAds||0}, WhatsApp: ${S.ordWa||0}, FB Organic: ${S.ordFborg||0}, Website: ${S.ordWeb||0}, Other: ${S.ordOth||0})
- Total Revenue: ৳${(S.rev||0).toLocaleString()} | AOV: ৳${S.aov||0}
- Revenue from Ads: ৳${(S.revAds||0).toLocaleString()} | Revenue Organic: ৳${(S.revOrg||0).toLocaleString()}
- Delivered: ${S.del||0} | Pending: ${S.pend||0} | Cancelled: ${S.canc||0} | Delivery Rate: ${deliveryRate}%

MONTHLY TARGET:
- Month Revenue Target: ৳${(S.mthTgt||0).toLocaleString()} | Achieved: ৳${(S.mthAch||0).toLocaleString()} (${mthPct}%)
- Month Orders Target: ${S.mthOrdTgt||0} | Achieved: ${S.mthOrdAch||0}
- Currently: Week ${S.wkNum||1} of 4. Expected pace: ${expPct}%. Actual: ${mthPct}%. ${mthPct>=expPct?'AHEAD':'BEHIND'} by ${Math.abs(mthPct-expPct)}%
- On Track Status: ${S.ontrack||'unknown'} | Reason: ${S.reason||'none'}

PAID ADS (Meta/Facebook):
- Total Spend: ৳${(M.spend||0).toLocaleString()} | Total ROAS: ${roas}x | CPA: ৳${cpa}
- Total Impressions: ${(M.impr||0).toLocaleString()} | Clicks: ${(M.clicks||0).toLocaleString()}
Individual Ads:
${adsSummary || '  No individual ad data provided'}
- Marketing Team Budget Recommendation: ${M.bgtRec||'none'}

ORGANIC & SOCIAL MEDIA:
- Facebook: ${M.fbAct||0}/${M.fbTgt||0} posts (${fbPct}% of target) | Missed reason: ${M.fbMiss||'none'}
- Instagram: ${M.igAct||0}/${M.igTgt||0} posts | Missed reason: ${M.igMiss||'none'}
- Organic Reach: ${(M.reach||0).toLocaleString()} | Impressions: ${(M.orgImpr||0).toLocaleString()}
- Likes: ${M.likes||0} | Comments+Shares: ${M.eng||0}
- Organic Orders: ${M.orgOrders||0} | Organic Revenue: ৳${(M.orgRev||0).toLocaleString()}
- Best Content: ${M.best||'not provided'}
- What Worked: ${M.worked||'not provided'}
- Problems: ${M.prob||'not provided'}
- Organic Strategy: ${M.orgStrat||'not provided'}
- Next Week Plan: ${M.plan||'not provided'}

CHANNEL CONVERSATIONS:
- WhatsApp: ${S.waConv||0} convs → ${S.waConvOrd||0} orders (${S.waConv>0?Math.round((S.waConvOrd||0)/(S.waConv)*100):0}% CVR) → ৳${(S.waConvRev||0).toLocaleString()} | Response time: ${S.waResp||'unknown'}
- Facebook Messenger: ${S.fbConv||0} convs → ${S.fbConvOrd||0} orders (${S.fbConv>0?Math.round((S.fbConvOrd||0)/(S.fbConv)*100):0}% CVR) → ৳${(S.fbConvRev||0).toLocaleString()} | Response time: ${S.fbResp||'unknown'}
- Facebook Comments: ${S.fbCmtConv||0} convs → ${S.fbCmtOrd||0} orders (${S.fbCmtConv>0?Math.round((S.fbCmtOrd||0)/(S.fbCmtConv)*100):0}% CVR) → ৳${(S.fbCmtRev||0).toLocaleString()}
- Phone/Hotline: ${S.phConv||0} calls → ${S.phConvOrd||0} orders (${S.phConv>0?Math.round((S.phConvOrd||0)/(S.phConv)*100):0}% CVR) → ৳${(S.phConvRev||0).toLocaleString()}
- Website: ${S.webConv||0} inquiries → ${S.webConvOrd||0} orders → ৳${(S.webConvRev||0).toLocaleString()}
- Overall CVR: ${overallCVR}% from ${totalConvs} total conversations
- Missed conversations: ${S.missedConv||0} | Reason: ${S.missedReason||'none'}

CUSTOMERS:
- New: ${S.newCust||0} | Returning: ${S.retCust||0} | Repeat Rate: ${retPct}%
- Avg repeat interval: ${S.repeatInt||'unknown'}
- Why new customers found us: ${S.newReason||'unknown'}
- Why customers return: ${S.returnReason||'unknown'}

PRODUCTS:
${prodSummary || '  No product data provided'}

SUPPLY CHAIN:
- Reorder needed: ${S.reorder||'no'}
- Procurement budget needed: ৳${(S.procBgt||0).toLocaleString()}
Stock alerts:
${stockSummary}
- Supplier notes: ${S.supNotes||'none'}

SALES TEAM NOTES:
- Customer feedback: ${S.cust||'none'}
- CEO action requested: ${S.ceoAct||'none'}
- Other: ${S.misc||'none'}

${previousWeek ? `========= PREVIOUS WEEK COMPARISON =========
- Revenue: ৳${(prevRevenue).toLocaleString()} → ৳${(S.rev||0).toLocaleString()} (${revGrowth !== null ? (revGrowth > 0 ? '+' : '') + revGrowth + '%' : 'no prev data'})
- Orders: ${prevOrders} → ${S.totOrd||0} (${ordGrowth !== null ? (ordGrowth > 0 ? '+' : '') + ordGrowth + '%' : 'no prev data'})
- Ad Spend: ৳${prevAdSpend.toLocaleString()} → ৳${(M.spend||0).toLocaleString()} (${spendGrowth !== null ? (spendGrowth > 0 ? '+' : '') + spendGrowth + '%' : 'no prev data'})
- Previous ROAS: ${prevAdSpend > 0 ? ((previousWeek?.sales?.revAds||0)/prevAdSpend).toFixed(2) : 'N/A'}x → Current: ${roas}x` : '========= NO PREVIOUS WEEK DATA FOR COMPARISON ========='}

========= YOUR TASK =========

Provide a sharp, expert CEO briefing. Be specific — use the actual numbers. Be direct — say what's working and what isn't. Format in clean sections using markdown.

Structure your response EXACTLY as follows:

## 🎯 Executive Summary
(2-3 sharp sentences. Overall verdict on this week's performance.)

## 📊 Revenue & Target Performance
(Analyse revenue vs target pace. Is the business on track? What's driving performance? Week-over-week change if available.)

## 📣 Paid Ads Deep Dive
(ROAS analysis per ad. Exact recommendations: which ads to scale, pause, or rework and WHY. Budget reallocation advice with specific ৳ amounts.)

## 🌱 Organic & Content Performance
(Posting consistency. What content worked. Organic conversion quality. Specific content ideas for next week based on what's already working.)

## 💬 Channel Intelligence
(Which channel converts best and why. Response time impact. What to do with missed conversations. Priority ranking with reasoning.)

## 👥 Customer Intelligence
(New vs returning analysis. Retention health. Specific retention strategy based on repeat interval. LTV opportunity.)

## 📦 Supply Chain Decision
(Stock risk assessment. Specific procurement decision — approve/delay/urgency. Which products to watch.)

## ⚡ Top 5 CEO Actions — Do This Week
(Numbered. Specific. Actionable. Include ৳ amounts where relevant. These should be things only the CEO can decide or approve.)

## 📈 Next Week Forecast & Strategy
(Revenue forecast range for next week based on current trend. Specific budget allocation recommendation. Strategy for hitting monthly target.)

## ⚠️ Risks to Watch
(2-3 specific risks that could hurt performance if not addressed. Be direct.)`;

    const requestBody = JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 3000,
      messages: [{ role: 'user', content: prompt }]
    });

    const result = await httpsPost({
      hostname: 'api.anthropic.com',
      path: '/v1/messages',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'Content-Length': Buffer.byteLength(requestBody),
      }
    }, requestBody);

    const parsed = JSON.parse(result.body);
    if (result.status !== 200) {
      return { statusCode: result.status, body: JSON.stringify({ error: parsed.error?.message || 'Claude API error' }) };
    }

    const analysis = parsed.content?.[0]?.text || 'No analysis returned.';
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify({ analysis, weekLabel: M.wlabel })
    };

  } catch (err) {
    console.error('ai-analyze error:', err);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};
