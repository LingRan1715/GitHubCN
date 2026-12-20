// Only local fixtures. All requests, including navigations, are intercepted.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = path.join(__dirname, '..');
const installed = fs.readFileSync(path.join(base, 'GitHubCN.user.js'),'utf8');
const original = fs.readFileSync(path.join(base, 'upstream/fvsonar-2.0.5.user.js'),'utf8');
const fixture = '<!doctype html><html><head><title>Overview · owner/repo</title></head><body>' +
 '<span id="notice">You don’t have permissito enable this feature</span><span id="permission">You don’t have permission to enable this feature.</span>'+
 '<h3 id="alerts">Dependabot alerts •</h3><button id="enable" disabled>Enable Dependabot alerts</button>'+
 '<button id="fix" aria-label="Coding task prompt">Fix a bug</button><p id="fixDesc">Get help diagnosing and fixing an error</p>'+
 '<a id="usage">Actions Usage Metrics</a><button id="keys">Type <kbd>/</kbd> to search</button>'+
 '<nav><a href="/owner/repo/actions" id="nav">Actions</a></nav>'+
 '<p><a id="private" href="#new">Create a private view</a> to track your work.</p>'+
 '<p><a id="shared" href="#all">Create a shared view</a> for everyone in this repository.</p>'+
 '<textarea placeholder="Give Copilot a background task to work on">Add tests</textarea>'+
 '<div contenteditable="true" data-placeholder="Give Copilot a background task to work on"><span>Search runs</span></div>'+
 '<div id="cards"><h2>Get started with agents</h2><button>Add tests</button><button>Explain repository</button><button>Improve docs</button>'+
 '<p>Cover important behaviors and edge cases</p><p>Understand the codebase and where to start</p><p>Make a project easier to understand and use</p></div>'+
 '<button id="model">Copilot Fusion</button><button id="mode">Interactive</button>'+
 '<div id="flow">No workflows found</div><input id="query" placeholder="Search runs" value="is:open author:@me">'+
 '<button id="timer">Auto-refresh: 30s</button><button id="split"><span>Auto-refresh:</span><span>30s</span></button>'+
 '<button id="bot">Dependabot</button><p id="deps">The owner of this repository has not enabled the dependency graph. Once enabled, you can <a href="#deps">track this repository’s dependencies</a>.</p>'+
 '<article class="markdown-body">Actions <button>Add tests</button></article><pre>Search runs</pre><code>Add tests</code>'+
 '<div class="comment-body">Explain repository</div><div class="branch-name">Actions</div><a href="/a/b/blob/main/Actions">Actions</a>'+
 '<div data-testid="issue-title">Improve docs</div><span itemprop="name">Actions</span><div class="cm-editor">Search runs</div>'+
 '<span id="shield" translate="no">Actions</span><button title="Search runs" id="tip">Fictional Widget Control</button>'+
 '<section id="late"></section><section id="shadow"></section><div id="splitCard"><h3><span>Get started </span><b>with agents</b></h3></div>'+
 '</body></html>';
const expected = {
 '#notice':'你没有权限启用此功能','#permission':'你没有权限启用此功能。','#alerts':'依赖漏洞警报 •','#enable':'启用依赖漏洞警报',
 '#fix':'修复错误', '#fixDesc':'协助排查并修复错误','#usage':'工作流用量统计',
 '#nav':'自动化工作流','#private':'创建私有视图','#shared':'创建共享视图','#timer':'自动刷新：30 秒','#split':'自动刷新：30 秒',
 '#flow':'未找到工作流','#bot':'依赖更新机器人','#mode':'交互模式','#model':'Copilot 融合模式',
 '#splitCard':'开始使用智能体','textarea':'Add tests','[contenteditable]':'Search runs','article':'Actions Add tests',
 'pre':'Search runs','code':'Add tests','.comment-body':'Explain repository','.branch-name':'Actions',
 'a[href*="/blob/"]':'Actions','[data-testid=issue-title]':'Improve docs','[itemprop=name]':'Actions','.cm-editor':'Search runs','#shield':'Actions'
};
(async()=>{
 const browser = await chromium.launch({channel:'msedge',headless:true,args:['--disable-background-networking']});
 try {
  const errors=[];
  const ctx = await browser.newContext({serviceWorkers:'block'});
  await ctx.route('**/*',r=>r.request().isNavigationRequest()
    ? r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:fixture}) : r.abort());
  const page = await ctx.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
   window.commands = new Map();
   window.GM_getValue = (k,d)=>JSON.parse(localStorage.getItem(k)??'null')??d;
   window.GM_setValue = (k,v)=>localStorage.setItem(k,JSON.stringify(v));
   window.GM_registerMenuCommand = (k,f)=>{commands.set(k,f);return k};
   window.GM_unregisterMenuCommand = k=>commands.delete(k);
   window.GM_xmlhttpRequest = ()=>{};
  });
  const go = async (route, script=installed) => {
   await page.goto('https://github.com/owner/repo/'+route);
   await page.addScriptTag({content:script});
  };
  await go('actions',original);
  assert.equal(await page.locator('#flow').textContent(),'No workflows found');
  assert.equal(await page.locator('#nav').textContent(),'Actions');
  for (const route of ['issues/views','agents','actions','network/dependencies','settings','pulls','projects','security','commits/main']) {
   await go(route);
   if (route === 'security') {
    assert.equal(await page.title(),'安全概览 · owner/repo');
    assert.equal(await page.locator('#enable').isDisabled(),true);
   }
   const got = await page.evaluate(keys => Object.fromEntries(keys.map(k=>[k,document.querySelector(k).textContent])),Object.keys(expected));
   for (const [key,value] of Object.entries(expected)) assert.equal(got[key],value,route+' '+key+' '+got[key]);
   const attr = async (sel,k) => page.locator(sel).getAttribute(k);
   assert.equal(await attr('#query','placeholder'),'搜索运行记录');
   assert.equal(await attr('textarea','placeholder'),'给 Copilot 分配一个后台任务');
   assert.equal(await attr('[contenteditable]','data-placeholder'),'给 Copilot 分配一个后台任务');
   assert.equal(await page.locator('#query').inputValue(),'is:open author:@me');
   assert.equal(await attr('#tip','title'),'搜索运行记录');
   assert.equal(await attr('#fix','aria-label'),'编程任务提示');
   assert.match(await page.locator('#keys').textContent(),/^请按 \/ /);
   assert.equal(await attr('#private','href'),'#new');
   assert.doesNotMatch(await page.locator('#cards').innerText(),/[a-z]/i);
   assert.doesNotMatch(await page.locator('#deps').innerText(),/[a-z]/i);
   assert.doesNotMatch(await page.locator('body>p').allTextContents().then(x=>x.join('')),/[a-z]/i);
   console.log(route,'OK');
  }
  await page.evaluate(()=>{
   const late=document.querySelector('#late');
   late.innerHTML='<button title="Search runs">Auto-refresh: 4m</button><input aria-placeholder="Search runs"><p class="comment-body">No workflows found</p>';
   late.querySelector('button').onclick=()=>window.ran=true;
   const shadow=document.createElement('div');
   shadow.attachShadow({mode:'open'}).innerHTML='<button>Search runs</button>';
   document.querySelector('#shadow').append(shadow);
   history.pushState({},'', '/owner/repo/actions');
   document.dispatchEvent(new Event('turbo:load'));
  });
  await page.locator('#late button').click();
  assert.equal(await page.evaluate(()=>window.ran),true);
  assert.equal(await page.locator('#late button').textContent(),'自动刷新：4 分钟');
  assert.equal(await page.locator('#late input').getAttribute('aria-placeholder'),'搜索运行记录');
  assert.equal(await page.locator('#late p').textContent(),'No workflows found');
  assert.equal(await page.locator('#shadow button').textContent(),'搜索运行记录');
  await page.evaluate(()=>{
   document.querySelector('#late button').firstChild.data='Auto-refresh: 5s';
   document.querySelector('#late input').setAttribute('aria-placeholder','Add tests');
   document.querySelector('#split span:last-child').firstChild.data='45s';
  });
  assert.equal(await page.locator('#late button').textContent(),'自动刷新：5 秒');
  assert.equal(await page.locator('#late input').getAttribute('aria-placeholder'),'补充测试');
  assert.equal(await page.locator('#split').textContent(),'自动刷新：45 秒');
  const panelTest=await page.evaluate(()=>{
   const attach=Element.prototype.attachShadow;
   let panel;
   Element.prototype.attachShadow=function(o){panel=attach.call(this,o);return panel};
   [...commands].find(([k])=>k.includes('检查漏翻'))[1]();
   const click = t=>Array.from(panel.querySelectorAll('button')).find(b=>b.textContent===t).click();
   const candidates=panel.querySelector('div').textContent;
   click('切换高亮');
   const marked = document.querySelector('#tip').hasAttribute('data-githubcn-miss');
   panel.querySelector('textarea').value='Actions=我的流程\nIssues=工单';
   click('保存个人词条');click('关闭');
   return [marked,candidates,document.querySelectorAll('[data-githubcn-miss]').length];
  });
  assert.equal(panelTest[0],true);
  assert.match(panelTest[1],/Fictional Widget Control/);
  assert.doesNotMatch(panelTest[1],/Explain repository|Search runs|Add tests/);
  assert.equal(panelTest[2],0);
  await page.evaluate(()=>{
   const attach=Element.prototype.attachShadow;
   Element.prototype.attachShadow=function(o){window.reviewRoot=attach.call(this,o);return reviewRoot};
   [...commands].find(([k])=>k.includes('检查漏翻'))[1]();
   Element.prototype.attachShadow=attach;
   window.reviewClick=t=>[...reviewRoot.querySelectorAll('button')].find(b=>b.textContent===t).click();
   window.misses=()=>reviewRoot.querySelector('div').textContent;
   reviewRoot.querySelector('textarea').value='Unsaved=未保存';
   reviewClick('切换高亮');
   document.querySelector('#late').innerHTML='<div role="menuitemradio">Fictional Menu Entry</div><span role="option">Fictional Menu Entry</span>'+
    '<span role="tooltip">Hover Explanation</span><button aria-description="Private Control Help">Open</button>'+
    '<button hidden>Invisible Control</button><button><a data-testid="issue-title-link">Sensitive Issue Title</a></button>'+
    '<span class="markdown-body"><button>Hidden User Content</button></span><input value="Never Collect Me">';
  });
  const waitReview=fn=>page.waitForFunction(fn,null,{timeout:3500});
  await waitReview(()=>misses().includes('Hover Explanation') && misses().includes('Private Control Help'));
  const dynamic=await page.evaluate(()=>misses());
  assert.equal(dynamic.split('Fictional Menu Entry').length,2);
  assert.doesNotMatch(dynamic,/Invisible Control|Sensitive Issue Title|Hidden User Content|Never Collect Me/);
  assert.equal(await page.locator('#late [data-githubcn-miss]').count(),4);
  await page.evaluate(()=>{
   document.querySelector('#late').replaceChildren();
   document.querySelector('#tip').setAttribute('data-tooltip','Updated Tooltip Example');
  });
  await waitReview(()=>misses().includes('Hover Explanation（已收起）') && misses().includes('Updated Tooltip Example'));
  await page.evaluate(()=>reviewClick('重新扫描'));
  assert.doesNotMatch(await page.evaluate(()=>misses()),/Hover Explanation/);
  assert.equal(await page.evaluate(()=>reviewRoot.querySelector('textarea').value),'Unsaved=未保存');
  await page.evaluate(()=>{
   reviewClick('关闭');
   document.querySelector('#late').innerHTML='<button>After Panel Closure</button>';
  });
  assert.equal(await page.locator('[data-githubcn-miss],[data-githubcn-panel]').count(),0);
  await page.evaluate(()=>{
   [...commands].find(([k])=>k.includes('检查漏翻'))[1]();
   history.pushState({},'', '/owner/repo/issues');
   document.dispatchEvent(new Event('turbo:load'));
  });
  await page.locator('[data-githubcn-panel]').waitFor({state:'detached',timeout:3000});
  console.log('Live review, deduplication, rescan, privacy and navigation cleanup OK');
  await go('actions');
  assert.equal(await page.locator('#nav').textContent(),'我的流程');
  // Start before the document element exists, as with a document-start userscript.
  const early = await ctx.newPage();
  early.on('pageerror',e=>errors.push(e.message));
  await early.addInitScript({content:installed});
  const samples = [
   ['/owner/repo/agents/automation-runs','Automation runs · owner/repo','自动化运行记录 · owner/repo',
    '<nav><a><span>Runs</span></a></nav><h2>Automation runs</h2><div>Track automation progress and review results.</div>'+
    '<div role="form" aria-label="Search automation runs"><label class="FormControl-label sr-only" for="q">Search automation runs</label>'+
    '<input id="q" role="combobox" placeholder="Search or filter runs" value="is:open author:@me"></div>'+
    '<span id="count">0 runs</span><h2>No automation runs yet</h2><p>Runs started by the automations in this repository will appear here.</p>',
    '运行记录自动化运行记录跟踪自动化任务的进度并查看结果。搜索自动化运行记录0 条运行记录暂无自动化运行记录此仓库中自动化任务的运行记录将显示在这里。','搜索自动化运行记录'],
   ['/new','New issue','新建议题','<h3>Choose hash algorithm</h3><button aria-label="Choose hash algorithm: SHA-256">SHA-256</button>','选择哈希算法SHA-256','选择哈希算法：SHA-256'],
   ['/repos','Repositories','仓库','<label>Repository filters</label><button aria-label="Sort by Last pushed descending"></button>','仓库筛选条件','按最后推送时间降序排列'],
   ['/notifications','Notifications','通知','<label>Customize filters</label><input aria-label="Search notifications">','自定义筛选条件','搜索通知'],
   ['/projects','Projects','项目','<h3>23 recently viewed</h3><input aria-label="Search all projects">','最近查看（23）','搜索所有项目'],
   ['/pulls/inbox','Inbox · Pull requests','收件箱 · 拉取请求','<button aria-label="Expand Needs your teams’ review">Needs your teams’ review</button>','需要你的团队审查','展开“需要你的团队审查”'],
   ['/pulls','Pull requests','拉取请求','<button aria-label="Filter by age: Last month">Last month</button>','上个月','按时间范围筛选：上个月'],
   ['/issues/assigned','Assigned to me · Issues','分配给我 · 议题','<button data-hovercard-type="user" aria-label="Filter by author Actions">Actions</button>','Actions','按作者筛选：Actions'],
   ['/issues','Assigned to me · Issues','分配给我 · 议题','<span>Loading issues</span><button aria-label="Filter by author Actions"></button>','正在加载议题','按作者筛选：Actions'],
   ['/owner/repo/commits/main','Commits · owner/repo · GitHub','提交 · owner/repo · GitHub','<h3>Commits on Mar 6, 2012</h3><button aria-label="User selector"></button>','2012年3月6日的提交','用户选择器'],
   ['/owner/repo/blob/main/Files','Labels · owner/repo · GitHub','标签 · owner/repo · GitHub','<div class="text-mono"><div data-testid="blob-size"><span>1 lines (1 loc) · 13 Bytes</span></div></div><div data-testid="file-tree" aria-label="File Tree Navigation">Files</div>','1 行（1 行代码）· 13 字节Files','文件树导航'],
   ['/orgs/community/discussions','community · Discussions · GitHub','community · 讨论 · GitHub','<div class="QueryBuilder"><label class="FormControl-label">Search all discussions</label><span>Actions</span></div><a aria-label="Page 7..."></a>','搜索所有讨论Actions','第 7 页…'],
   ['/settings/security_analysis','GitHub Status','GitHub 服务状态','<button aria-label="Disable all Dependabot alerts">Dependabot alerts</button>','依赖漏洞警报','全部禁用依赖漏洞警报'],
   ['/owner/repo/issues/1','New issue · Issue #1 · owner/repo · GitHub',null,'<div data-testid="issue-body"><h2 class="sr-only">Description</h2><span class="sr-only">React with 👍</span><p class="markdown-body">Description</p><button aria-label="Actions for abc’s comment"></button></div>','描述用 👍 回应Description','abc 的评论操作'],
  ];
  for(const [path,title,translated,html,body,label] of samples) {
   const url = 'https://github.com'+path;
   await early.route(url,r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><title>'+title+'</title><main>'+html+'</main><span class="ref-selector-button-text-container">Actions</span><select><option>Projects</option></select>'}),{times:1});
   await early.goto(url);
   assert.equal(await early.locator('main').textContent(),body,path);
   if (translated) assert.equal(await early.title(),translated,path);
   else assert.match(await early.title(),/^New issue · /);
   assert.equal(await early.locator('main [aria-label]').getAttribute('aria-label'),label,path);
   if (path.endsWith('/automation-runs')) {
    const search = early.getByRole('combobox',{name:'搜索自动化运行记录'});
    assert.equal(await search.getAttribute('placeholder'),'搜索或筛选运行记录');
    assert.equal(await search.inputValue(),'is:open author:@me');
    const count = early.locator('#count');
    await count.evaluate(el=>el.innerHTML='<span>1</span> run');
    assert.equal(await count.textContent(),'1 条运行记录');
    await count.evaluate(el=>el.firstChild.textContent='2');
    assert.equal(await count.textContent(),'2 条运行记录');
    await count.evaluate(el=>el.innerHTML='1,234<!-- --> runs');
    assert.equal(await count.textContent(),'1,234 条运行记录');
    await early.locator('main').evaluate(el=>el.insertAdjacentHTML('beforeend',
     '<div role="group" aria-label="Run filters"><button role="menuitemcheckbox">Running</button></div>'+
     '<div class="QueryBuilder"><input class="query-builder-input" aria-label="Search automation runs" placeholder="Search or filter runs" value="Runs"></div>'));
    assert.equal(await early.getByRole('group',{name:'运行记录筛选条件'}).textContent(),'运行中');
    const protectedInput = early.locator('.query-builder-input');
    assert.equal(await protectedInput.getAttribute('aria-label'),'搜索自动化运行记录');
    assert.equal(await protectedInput.getAttribute('placeholder'),'搜索或筛选运行记录');
    assert.equal(await protectedInput.inputValue(),'Runs');
    await early.evaluate(()=>{
     history.pushState(null,'','/owner/repo/agents');
     document.querySelector('main').innerHTML='<button><b>Build a drum machine</b><span>Create and play beats in your browser</span></button>'+
      '<button><b>Play pong</b><span>Play a classic Pong game in your browser</span></button>'+
      '<code>0 runs</code><div class="comment-body">Build a drum machine</div><span class="branch-name">Runs</span>';
    });
    assert.deepEqual(await early.locator('main button').allTextContents(),['制作鼓机在浏览器中创作并播放节拍','玩乒乓球在浏览器中玩经典乒乓球游戏']);
    assert.deepEqual(await early.locator('main code, main .comment-body, main .branch-name').allTextContents(),['0 runs','Build a drum machine','Runs']);
   }
   assert.equal(await early.locator('select').inputValue(),'Projects');
   assert.equal(await early.locator('.ref-selector-button-text-container').textContent(),'Actions');
  }
  await early.evaluate(()=>{
   const div = document.createElement('div');
   div.innerHTML = '<button id="by" data-hovercard-type="user"><span class="prc-VisuallyHidden-VisuallyHidden-Q0qSB">Filter by author </span>Actions</button>'+
    '<kbd data-testid="keybinding-hint"><span><span class="prc-src-InternalVisuallyHidden-2YaI6">forward slash</span><span aria-hidden="true">/</span></span></kbd>'+
    '<div class="comment-body"><button><span class="sr-only">Filter by author </span>Actions</button></div>'+
    '<span id="types-collapsed-button-description" class="sr-only">Change the <!-- -->Issues<!-- --> type filter</span>';
   document.body.append(div);
  });
  const by = early.locator('#by');
  assert.equal(await by.textContent(),'按作者筛选 Actions');
  assert.equal(await early.locator('kbd').textContent(),'正斜杠/');
  assert.equal(await early.locator('.comment-body button').textContent(),'Filter by author Actions');
  assert.equal(await early.locator('#types-collapsed-button-description').textContent(),'更改议题类型筛选条件');
  await by.evaluate(el=>el.firstChild.firstChild.data='Filter by assignee ');
  assert.equal(await by.textContent(),'按负责人筛选 Actions');
  await by.evaluate(el=>el.firstChild.textContent='Filter by author ');
  assert.equal(await early.getByRole('button',{name:'按作者筛选 Actions',exact:true}).count(),1);
  // Issue controls share a protected container with the author's Markdown.
  await early.locator('[data-testid=issue-body]').evaluate(body=>{
   body.insertAdjacentHTML('beforeend',
    '<div class="ActivityHeader-module_test"><span id="opened">opened <time>昨天</time></span>'+
    '<button><span class="MarkdownLastEditedBy-module_test">Last edited by <b>Actions</b></span></button></div>'+
    '<div data-testid="issue-body-viewer"><div class="markdown-body"><p>Create sub-issue</p><button>Add artifact</button></div>'+
    '<button id="sub"><span>Create sub-issue</span></button><button aria-labelledby="more"></button>'+
    '<span id="more" class="prc-TooltipV2-Tooltip-test">View more sub-issue options</span>'+
    '<button id="artifact"><span>Add artifact</span></button></div>');
   body.insertAdjacentHTML('afterend','<div class="ReferencesSection-module_test"><h2>Mentioned in</h2><span>8</span>'+
    '<section aria-label="Mentioned in"><a data-hovercard-type="issue">Add artifact</a></section>'+
    '<button aria-labelledby="toggle"></button><span id="toggle" class="prc-TooltipV2-Tooltip-test">Collapse Mentioned in</span></div>');
  });
  const issueControls = early.locator('#sub, #artifact, #opened, .MarkdownLastEditedBy-module_test, .ReferencesSection-module_test h2, #more, #toggle');
  assert.deepEqual(await issueControls.allTextContents(),['创建于 昨天','上次编辑者：Actions','创建子议题','查看更多子议题选项','添加制品','提及此议题','收起提及此议题的内容']);
  assert.equal(await early.getByRole('region',{name:'提及此议题'}).count(),1);
  assert.deepEqual(await early.locator('.markdown-body p, .markdown-body button, section a').allTextContents(),['Create sub-issue','Add artifact','Add artifact']);
  await early.locator('#sub span').evaluate(el=>el.firstChild.data='Add sub-issue');
  await early.locator('#artifact span').evaluate(el=>el.textContent='Add artifact');
  await early.locator('#toggle').evaluate(el=>el.textContent='Expand Mentioned in');
  assert.equal(await early.locator('#sub').textContent(),'添加子议题');
  assert.equal(await early.locator('#artifact').textContent(),'添加制品');
  assert.equal(await early.getByRole('button',{name:'展开提及此议题的内容'}).count(),1);
  await early.locator('main').evaluate(el=>el.innerHTML=
   '<button id="state" aria-label="Status: Backlog"><span>Backlog</span></button>'+
   '<ul role="menu">'+['Draft','Backlog','Todo','In progress','In review','Done','Not planned','Duplicate'].map(s=>
    '<li role="menuitemradio" aria-checked="false"><span class="prc-ActionList-ItemLabel-x">'+s+'</span></li>').join('')+'</ul>'+
   '<svg class="octicon-issue-opened" aria-label="Backlog"></svg><h3>Type</h3>'+
   '<button aria-label="Actions for abc’s comment, 6:29 AM yesterday">Is blocking (1)</button>'+
   '<div class="markdown-body"><button data-testid="tasklist-item-menu" aria-label="Open Backlog task options">Backlog</button></div>'+
   '<div class="PinnedIssueCard-module"><button aria-label="View 原始标题"></button></div>'+
   '<button aria-label="Select: 自定义标题"></button><span class="issue-label">Backlog</span>'+
   '<a data-testid="issue-title-link">In review</a><code>Todo</code><p class="comment-body">Is blocking</p>');
  assert.deepEqual(await early.locator('li').allTextContents(),['草案','待规划','待办','进行中','审核中','已完成','未计划','重复']);
  assert.equal(await early.locator('#state').textContent(),'待规划');
  assert.deepEqual(await early.locator('main [aria-label]').evaluateAll(els=>els.map(el=>el.getAttribute('aria-label'))),
   ['状态：待规划','待规划','abc 的评论操作，昨天上午 6:29','打开任务选项：Backlog','查看：原始标题','选择：自定义标题']);
  assert.deepEqual(await early.locator('main').locator('h3,button:nth-of-type(2),.markdown-body,.issue-label,a,code,.comment-body').allTextContents(),
   ['类型','正在阻塞（1）','Backlog','Backlog','In review','Todo','Is blocking']);
  await early.locator('#state').evaluate(el=>{el.setAttribute('aria-label','Status: In review'); el.firstChild.firstChild.data='In review'});
  assert.equal(await early.getByRole('button',{name:'状态：审核中'}).textContent(),'审核中');
  await early.locator('svg').evaluate(el=>el.setAttribute('aria-label','In Review'));
  assert.equal(await early.locator('svg').getAttribute('aria-label'),'审核中');
  assert.equal(await early.locator('li[aria-checked=false]').count(),8);
  await early.goto('https://github.com/orgs/demo/projects/3');
  await early.locator('body').evaluate(el=>el.innerHTML=
   '<div role="tablist"><div role="tab">Backlog</div><button role="tab">New view</button></div>'+
   '<div role="columnheader">Priority<button aria-label="Linked pull requests column options"></button></div>'+
   '<button aria-label="View options for 计划 A">Workflows (6 enabled)</button><button aria-label="自定义 column options">Board</button>'+
   '<span role="option">Roadmap</span><span role="option">Table</span><div role="gridcell" data-field-name="Status">In Review</div>'+
   '<div role="gridcell" data-field-name="Custom">Board</div><a href="/demo/repo/issues/3"><h3>Team planning</h3></a>'+
   '<h2 class="Title__xx">Exploring</h2><h2 class="Title__xx">Backlog</h2><input value="status:Backlog" placeholder="Filter by keyword or by field">'+
   '<h2>There aren’t any archived items</h2><span>23 matching items</span><h4>Start from scratch</h4>');
  assert.deepEqual(await early.locator('body>*').allTextContents(),['Backlog新建视图','优先级','工作流（已启用 6 个）','看板','路线图','表格','审核中','Board','Team planning','Exploring','待规划','','暂无归档条目','23 个匹配的条目','从头开始']);
  assert.deepEqual(await early.locator('button[aria-label]').evaluateAll(els=>els.map(el=>el.getAttribute('aria-label'))),
   ['关联的拉取请求列选项','视图选项：计划 A','自定义列选项']);
  assert.equal(await early.locator('input').inputValue(),'status:Backlog');
  await early.locator('body').evaluate(el=>el.innerHTML='<div role="grid"><div role="columnheader" aria-colindex="2">Status</div>'+
   '<div role="cell" aria-colindex="2"><button>Backlog</button></div><div role="cell" aria-colindex="3"><button title="Board">Board</button></div></div>');
  assert.deepEqual(await early.locator('[role=cell]').allTextContents(),['待规划','Board']);
  assert.equal(await early.locator('[title]').getAttribute('title'),'Board');
  console.log('Issue statuses, task menus, project views, board and field values OK');
  await early.close();
  console.log(samples.length,'document-start scenarios OK');
  assert.deepEqual(errors,[]);
  console.log('Dynamic, shadow DOM, input protection, menu, highlighting, custom priority OK');
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
