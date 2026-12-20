'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const root = __dirname;
  const shots = path.join(root, 'screenshots');
  fs.mkdirSync(shots, { recursive: true });
  const port = 4190;
  const baseUrl = 'http://127.0.0.1:' + port;
  const server = spawn(process.execPath, ['server.mjs'], {
    cwd: root,
    env: Object.assign({}, process.env, {
      PORT: String(port),
      AI_PROVIDER: 'mock'
    }),
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let serverOutput = '';
  server.stdout.on('data', (chunk) => { serverOutput += chunk.toString(); });
  server.stderr.on('data', (chunk) => { serverOutput += chunk.toString(); });
  process.on('exit', () => server.kill());

  let ready = false;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      await new Promise((resolve, reject) => {
        const request = http.get(baseUrl + '/api/ai/health', (response) => {
          response.resume();
          if (response.statusCode === 200) resolve();
          else reject(new Error('HTTP ' + response.statusCode));
        });
        request.setTimeout(1000, () => request.destroy(new Error('timeout')));
        request.on('error', reject);
      });
      ready = true;
      break;
    } catch {
      // Server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (!ready) throw new Error('UI test server failed:\n' + serverOutput);

  const browser = await chromium.launch({
    headless: true,
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  });
  const page = await browser.newPage({
    viewport: { width: 430, height: 900 },
    deviceScaleFactor: 2
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto(baseUrl);
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  await page.getByRole('heading', { name: '给此刻的你，留一点余力' }).waitFor();
  await page.getByText('用几分钟，选一个现在做得到的小方法').waitFor();
  assert.equal(await page.locator('#dataBadge').textContent(), '未录入');
  await page.getByRole('heading', { name: '还没有足够信息' }).waitFor();
  await page.getByRole('heading', { name: '还没有健康数据' }).waitFor();
  assert.equal(await page.getByRole('button', { name: /疲惫/ }).getAttribute('aria-pressed'), 'false');
  const launchAi = page.locator('.ai-launch-card [data-action="open-chat"]');
  assert.equal(await launchAi.isDisabled(), true);
  await page.screenshot({ path: path.join(shots, '00-empty.png'), fullPage: true });
  await page.locator('[data-tab="plan"]').click();
  await page.getByRole('heading', { name: '先排重要的事，再给余力留位置' }).waitFor();
  await page.getByText('还没有放到首页的场景').waitFor();
  await page.getByText('还没有任务。可以手动添加，也可以导入 ICS。').waitFor();
  await page.getByText('还没有设置余力底线').waitFor();
  await page.screenshot({ path: path.join(shots, '00b-empty-plan.png'), fullPage: true });
  await page.locator('[data-tab="home"]').click();
  await page.getByRole('heading', { name: '给此刻的你，留一点余力' }).waitFor();
  await page.locator('#dataBadge').click();
  await page.locator('#sheet').getByRole('heading', { name: '还没有健康数据' }).waitFor();
  await page.getByRole('button', { name: '载入演示数据（仅用于体验）' }).click();
  assert.equal(await page.locator('#dataBadge').textContent(), '演示数据');
  await page.getByText('接口演示').first().waitFor();
  await launchAi.waitFor();
  await page.getByRole('button', { name: '自己写' }).click();
  await page.getByPlaceholder(/刚运动完/).fill('刚运动完，脑子还有点兴奋');
  await page.getByRole('button', { name: '记下这个状态' }).click();
  await page.getByRole('button', { name: /刚运动完，脑子还有点兴奋/ }).waitFor();
  await page.getByRole('button', { name: '偏低' }).click();
  await page.getByRole('button', { name: '10 分钟' }).click();
  await page.getByRole('button', { name: '独处' }).click();
  assert.equal(await launchAi.isEnabled(), true);
  await page.screenshot({ path: path.join(shots, '01-home.png'), fullPage: true });

  await page.getByRole('button', { name: /紧绷/ }).click();
  await page.getByRole('button', { name: '这和我不太像' }).click();
  await page.getByRole('button', { name: /我刚运动完/ }).click();
  await page.getByText('已按“我刚运动完”修正').waitFor();
  await page.screenshot({ path: path.join(shots, '02-corrected.png'), fullPage: true });

  await page.locator('[data-tab="chat"]').click();
  await page.getByRole('heading', { name: '先聊聊，再一起做件小事' }).waitFor();
  await page.locator('#chatInput').fill('考试周很累，不想说话，但也不想完全停下来。');
  await page.getByRole('button', { name: '发送' }).click();
  await page.getByText('我听到').first().waitFor();
  assert.equal(await page.locator('.chat-message.assistant').count(), 2);
  assert.equal(await page.getByRole('button', { name: '查看小余选择的三个实验' }).count(), 0);
  await page.screenshot({ path: path.join(shots, '02b-chat.png'), fullPage: true });
  await page.locator('#chatInput').fill('我不想说话，但也不想完全停下来，给我几个方案吧。');
  await page.getByRole('button', { name: '发送' }).click();
  await page.getByRole('button', { name: '查看小余选择的三个实验' }).waitFor();
  await page.screenshot({ path: path.join(shots, '02c-chat-plan.png'), fullPage: true });
  await page.getByRole('button', { name: '查看小余选择的三个实验' }).click();
  await page.getByRole('heading', { name: 'AI 选出的三次实验' }).waitFor();
  await page.getByText('AI 接口演示').waitFor();
  await page.getByText('AI 听到的状态信号').waitFor();
  await page.getByText('仍然不确定').waitFor();
  assert.equal(await page.locator('.option-card').count(), 3);
  const firstOption = await page.locator('.option-card h3').first().textContent();
  await page.locator('[data-action="next-set"]').first().click();
  const replacement = await page.locator('.option-card h3').first().textContent();
  assert.notEqual(replacement, firstOption, '跳过应真正替换当前卡片');
  assert.equal(await page.locator('.option-card').count(), 3);
  await page.screenshot({ path: path.join(shots, '03-options.png'), fullPage: true });

  await page.locator('[data-action="choose-activity"]').first().click();
  await page.getByRole('heading', { name: '正在进行' }).waitFor();
  const before = await page.locator('#timerValue').textContent();
  await page.getByRole('button', { name: '开始计时' }).click();
  await page.waitForTimeout(1200);
  const after = await page.locator('#timerValue').textContent();
  assert.notEqual(before, after);
  await page.screenshot({ path: path.join(shots, '04-running.png'), fullPage: true });

  await page.getByRole('button', { name: /我做完了/ }).click();
  await page.getByRole('heading', { name: '完成后，记下变化' }).waitFor();
  await page.locator('[data-action="feedback-choice"][data-group="calm"][data-value="better"]').click();
  await page.locator('[data-action="feedback-choice"][data-group="energy"][data-value="same"]').click();
  await page.locator('[data-action="feedback-choice"][data-group="repeat"][data-value="yes"]').click();
  await page.locator('[data-action="feedback-choice"][data-group="interest"][data-value="curious"]').click();
  await page.getByPlaceholder(/例如：不想说话/).fill('比想象中容易开始');
  await page.screenshot({ path: path.join(shots, '05-feedback.png'), fullPage: true });
  await page.getByRole('button', { name: '记入我的余力画像' }).click();
  await page.getByText('这次实验已记下').waitFor();
  await page.getByText('续航新线索').waitFor();
  await page.screenshot({ path: path.join(shots, '06-result.png'), fullPage: true });

  await page.getByRole('button', { name: '看看我的余力足迹' }).click();
  await page.getByRole('heading', { name: '余力足迹' }).waitFor();
  assert.ok((await page.locator('.timeline-item').count()) >= 1);
  await page.getByText('续航线索').first().waitFor();
  assert.ok((await page.locator('.explore-row').count()) >= 1);
  await page.screenshot({ path: path.join(shots, '07-map.png'), fullPage: true });

  await page.locator('[data-tab="plan"]').click();
  await page.getByRole('heading', { name: '先排重要的事，再给余力留位置' }).waitFor();
  await page.screenshot({ path: path.join(shots, '11-exam-tasks.png'), fullPage: true });
  await page.getByRole('button', { name: '＋ 添加我的常见场景' }).click();
  await page.getByRole('heading', { name: '添加我的常见场景' }).waitFor();
  await page.locator('#scenarioName').fill('开题汇报');
  await page.locator('#scenarioHint').fill('查资料、做汇报、听反馈');
  await page.getByRole('button', { name: '保存场景' }).click();
  await page.locator('.scenario-select').filter({ hasText: '开题汇报' }).waitFor();
  await page.getByRole('button', { name: '管理全部场景' }).click();
  await page.getByRole('heading', { name: '管理首页常见场景' }).waitFor();
  await page.locator('label.switch:has(input[data-scenario-pin="exam"])').click();
  await page.locator('label.switch:has(input[data-scenario-pin="paper"])').click();
  await page.locator('#sheet').getByRole('button', { name: '完成', exact: true }).click();
  await page.locator('[data-action="set-scenario"][data-value="paper"]').waitFor();
  await page.locator('[data-action="set-scenario"][data-value="paper"]').click();
  await page.getByRole('button', { name: '载入场景示例' }).click();
  await page.getByText('整理文献综述').waitFor();
  await page.getByRole('button', { name: '添加任务' }).click();
  await page.getByRole('heading', { name: '添加任务或截止时间' }).waitFor();
  await page.locator('#taskName').fill('论文附录整理');
  await page.locator('#taskEstimate').fill('40');
  await page.getByRole('button', { name: '保存任务' }).click();
  await page.getByText('论文附录整理').waitFor();
  const today = new Date();
  today.setDate(today.getDate() + 5);
  const icsDate = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getDate()).padStart(2, '0')}`;
  const ics = [
    'BEGIN:VCALENDAR',
    'BEGIN:VEVENT',
    'SUMMARY:比赛材料提交',
    `DTSTART;VALUE=DATE:${icsDate}`,
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');
  await page.locator('#icsInput').setInputFiles({
    name: 'deadline.ics',
    mimeType: 'text/calendar',
    buffer: Buffer.from(ics, 'utf8')
  });
  await page.getByText('比赛材料提交').waitFor();
  await page.evaluate(() => {
    document.getElementById('app').scrollTop = 0;
  });
  await page.screenshot({ path: path.join(shots, '11a-plan-top.png'), fullPage: true });
  await page.getByRole('button', { name: '调整余力底线' }).click();
  await page.getByRole('heading', { name: '设置余力底线' }).waitFor();
  await page.locator('#boundaryStart').fill('19:00');
  await page.locator('#boundaryBed').fill('22:30');
  await page.locator('#boundaryToday').fill('120');
  await page.locator('#boundaryWeek').fill('600');
  await page.locator('#boundaryFocus').fill('45');
  await page.locator('#boundaryRest').fill('10');
  await page.getByRole('button', { name: '保存我的边界' }).click();
  await page.getByRole('button', { name: '让小余生成安排草案' }).click();
  await page.locator('.plan-result-card').waitFor();
  assert.ok((await page.locator('.plan-block').count()) >= 1);
  assert.ok(
    (await page.locator('.plan-block.recovery').count()) >= 1,
    '计划草案应包含恢复窗口'
  );
  await page.screenshot({ path: path.join(shots, '11-plan.png'), fullPage: true });
  await page.locator('[data-action="toggle-home-scenario"][data-value="exam"]').click();
  await page.locator('[data-tab="home"]').click();
  await page.locator('.home-scenario').filter({ hasText: '开题汇报' }).waitFor();
  assert.equal(
    await page.locator('.home-scenario').filter({ hasText: '考试周' }).count(),
    0,
    '从首页移除的场景不应继续显示'
  );
  assert.equal(
    await page.locator('.home-scenario').filter({ hasText: '比赛准备' }).count(),
    0,
    '未放到首页的场景不应继续显示'
  );
  await page.screenshot({ path: path.join(shots, '12-home-scenarios.png'), fullPage: true });
  await page.locator('.home-scenario').filter({ hasText: '开题汇报' }).click();
  await page.getByRole('heading', { name: '先排重要的事，再给余力留位置' }).waitFor();
  assert.equal(
    await page.locator('[data-action="set-scenario"][data-value^="custom-"]').getAttribute('aria-pressed'),
    'true'
  );

  await page.getByRole('button', { name: '我的', exact: true }).click();
  await page.getByRole('heading', { name: '我的设置' }).waitFor();
  await page.getByText('AI 采用的记忆').waitFor();
  await page.locator('label.switch:has(input[data-memory])').first().click();
  const storedMemory = await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('huixue-lab-v2'));
    return saved.aiMemory[0].enabled;
  });
  assert.equal(storedMemory, false, '关闭 AI 记忆后应保存用户选择');
  await page.getByRole('button', { name: '手动填写我的健康数据' }).click();
  await page.getByRole('heading', { name: '填写我的健康数据' }).waitFor();
  await page.locator('#healthSleep').fill('7.2');
  await page.locator('#healthSteps').fill('6100');
  await page.getByRole('button', { name: '保存我的数据' }).click();
  await page.getByText('我的健康数据已更新').waitFor();
  assert.equal(await page.locator('#dataBadge').textContent(), '我的数据');
  await page.getByRole('button', { name: '读取智能穿戴设备' }).click();
  await page.getByRole('heading', { name: '网页无法直接读取手表' }).waitFor();
  await page.getByRole('button', { name: '先手动填写' }).waitFor();
  await page.screenshot({ path: path.join(shots, '08-settings.png'), fullPage: true });

  const metrics = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    viewport: window.innerWidth,
    appTextLength: document.getElementById('app').textContent.length
  }));
  assert.equal(metrics.width, metrics.viewport, '页面不应出现横向溢出');
  assert.deepEqual(errors, [], '不应出现未处理的前端错误');

  const narrow = await browser.newPage({ viewport: { width: 320, height: 700 }, deviceScaleFactor: 2 });
  await narrow.goto(baseUrl);
  await narrow.evaluate(() => localStorage.clear());
  await narrow.reload();
  await narrow.getByRole('heading', { name: '给此刻的你，留一点余力' }).waitFor();
  const narrowMetrics = await narrow.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    viewport: window.innerWidth
  }));
  assert.equal(narrowMetrics.width, narrowMetrics.viewport, '320px 宽度不应横向溢出');
  await narrow.screenshot({ path: path.join(shots, '09-narrow.png'), fullPage: true });

  const wide = await browser.newPage({ viewport: { width: 768, height: 900 }, deviceScaleFactor: 1 });
  await wide.goto(baseUrl);
  const wideMetrics = await wide.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    viewport: window.innerWidth
  }));
  assert.equal(wideMetrics.width, wideMetrics.viewport, '桌面宽度不应横向溢出');

  const offline = await browser.newPage({ viewport: { width: 430, height: 900 }, deviceScaleFactor: 2 });
  const appPath = path.resolve(root, '..', 'deliverables', '回血实验室', 'index.html');
  await offline.goto(pathToFileURL(appPath).href);
  await offline.getByRole('heading', { name: '给此刻的你，留一点余力' }).waitFor();
  await offline.getByText('未连接').first().waitFor();
  await offline.locator('[data-tab="chat"]').click();
  await offline.getByRole('heading', { name: '先聊聊，再一起做件小事' }).waitFor();
  await offline.locator('#chatInput').fill('我现在有点累。');
  await offline.getByRole('button', { name: '发送' }).click();
  await offline.getByRole('heading', { name: '连接真实 AI 模型' }).waitFor();
  await offline.getByRole('button', { name: '先用离线规则', exact: true }).click();
  await offline.getByRole('heading', { name: '三次低负担实验' }).waitFor();
  await offline.screenshot({ path: path.join(shots, '10-offline-fallback.png'), fullPage: true });

  await browser.close();
  server.kill();
  console.log('UI tests passed');
  console.log(JSON.stringify({ metrics, narrowMetrics, wideMetrics }));
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

