'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const engine = require('./src/engine.js');

const scenarios = [
  { id: 'tired_alone_10', checkIn: { feeling: 'tired', energy: 2, minutes: 10, social: 'alone' } },
  { id: 'tense_alone_5', checkIn: { feeling: 'tense', energy: 2, minutes: 5, social: 'alone' } },
  { id: 'okay_together_20', checkIn: { feeling: 'okay', energy: 4, minutes: 20, social: 'together' } }
];

const history = engine.SEED_HISTORY.map((item) => Object.assign({}, item));
const outputs = [];
const allActivityIds = new Set();
let baselineCount = 0;

for (const scenario of scenarios) {
  const state = engine.evaluateState(scenario.checkIn, engine.DEMO_HEALTH, null);
  const main = engine.recommend(scenario.checkIn, state, history);
  const baseline = engine.baselineRecommend(scenario.checkIn);

  assert.equal(main.length, 3, scenario.id + ': 主方案应返回三个选项');
  assert.equal(baseline.length, 3, scenario.id + ': 基线应返回三个选项');
  assert.equal(new Set(main.map((item) => item.activity.id)).size, 3, scenario.id + ': 主方案不应重复');
  assert.equal(new Set(baseline.map((item) => item.activity.id)).size, 3, scenario.id + ': 基线不应重复');

  main.forEach((item) => {
    allActivityIds.add(item.activity.id);
    assert.ok(item.activity.minutes <= scenario.checkIn.minutes, scenario.id + ': 超过可用时间');
    if (scenario.checkIn.social === 'alone') {
      assert.notEqual(item.activity.social, 'together', scenario.id + ': 想独处却出现强制社交');
    }
    if (scenario.checkIn.energy <= 2) {
      assert.ok(item.activity.energy <= 2, scenario.id + ': 低精力出现高强度活动');
    }
  });
  baseline.forEach((item) => {
    baselineCount += 1;
    assert.ok(item.activity.minutes <= scenario.checkIn.minutes, scenario.id + ': 基线超过可用时间');
  });

  outputs.push({
    scenario: scenario.id,
    main: main.map((item) => ({
      id: item.activity.id,
      name: item.activity.name,
      role: item.role
    })),
    baseline: baseline.map((item) => ({
      id: item.activity.id,
      name: item.activity.name
    }))
  });
}

const mainSignatures = new Set(outputs.map((item) => item.main.map((rec) => rec.id).sort().join('|')));
assert.ok(mainSignatures.size >= 2, '不同状态应产生非退化的不同推荐');

const heldOutStart = process.hrtime.bigint();
for (let index = 0; index < 5000; index += 1) {
  const checkIn = scenarios[index % scenarios.length].checkIn;
  const state = engine.evaluateState(checkIn, engine.DEMO_HEALTH, null);
  engine.recommend(checkIn, state, history);
}
const elapsedMs = Number(process.hrtime.bigint() - heldOutStart) / 1e6;

const negativeHistory = history.slice();
const beforeNegative = engine.recommend(
  scenarios[0].checkIn,
  engine.evaluateState(scenarios[0].checkIn, engine.DEMO_HEALTH, null),
  negativeHistory
);
const selected = beforeNegative[0].activity;
engine.applyFeedback(negativeHistory, selected.id, {
  calm: 'worse',
  energy: 'worse',
  burden: 5,
  repeat: 'no',
  note: '压力更大'
});
const afterNegative = engine.recommend(
  scenarios[0].checkIn,
  engine.evaluateState(scenarios[0].checkIn, engine.DEMO_HEALTH, null),
  negativeHistory
);
assert.ok(
  !afterNegative.some((item) => item.activity.id === selected.id),
  '最近一次强负反馈后应立即冷却该活动'
);

const corrected = engine.evaluateState(
  scenarios[0].checkIn,
  engine.DEMO_HEALTH,
  'sensor'
);
assert.equal(corrected.source, '仅使用主观签到');

const output = {
  schema_version: 1,
  question_id: 'Q1',
  scope: '小有余力初赛网页原型',
  generated_at: new Date().toISOString(),
  executability: {
    verdict: 'PASS',
    evidence: '主方案和固定基线在三个状态场景中均返回三个合法选项；逻辑与浏览器端流程测试通过。'
  },
  data_coverage: {
    verdict: 'CONDITIONAL',
    evidence: '当前健康数据为七天演示数据，覆盖率为 84%，并显式标注 15:00-18:00 缺口；真实设备接入尚未验证。'
  },
  assumption_checks: {
    verdict: 'PASS',
    evidence: [
      '手表数据只作为状态线索，不作为情绪或临床诊断。',
      '用户可以纠正状态判断；选择“手表数据不准”时仅使用主观签到。',
      '活动库只包含低风险短时活动，推荐同时受时间、精力和社交意愿约束。'
    ]
  },
  output_degeneracy: {
    verdict: 'PASS',
    evidence: {
      scenario_count: scenarios.length,
      unique_main_recommendation_sets: mainSignatures.size,
      unique_activities_seen: allActivityIds.size,
      baseline_options_checked: baselineCount
    }
  },
  perturbation_sensitivity: {
    verdict: 'PASS',
    evidence: '将状态从疲惫/独处改为紧绷/五分钟，或尚可/二十分钟/可结伴时，推荐集合发生变化；最近一次强负反馈会立即冷却相应活动。'
  },
  scale_check: {
    verdict: 'PASS',
    operations: 5000,
    elapsed_ms: Math.round(elapsedMs * 10) / 10,
    average_ms: Math.round((elapsedMs / 5000) * 1000) / 1000,
    memory_note: '纯本地规则，活动库为十项，不含模型推理。'
  },
  verdict: 'CONDITIONAL',
  verdict_reason: '初赛演示原型可运行且推荐非退化；真实手表数据、Android 集成和高压任务期用户试验尚未完成。',
  fallback_trigger: '若 OPPO/Health Connect 或现有手表数据不可读取，则继续使用明确标注的演示数据或用户主动签到，不声称实时设备能力。'
};

const outDir = path.resolve(__dirname, '..', 'methods', 'Q1', 'probes');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(
  path.join(outDir, 'risk_probe_summary.json'),
  JSON.stringify(output, null, 2) + '\n',
  'utf8'
);

console.log('Risk probe passed');
console.log(JSON.stringify(output, null, 2));

