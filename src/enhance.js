    // GitHubCN · 2026-12-17. Keep user-authored content and editor values intact.
    const CN_PROTECT = [
        '[data-githubcn-panel]', '.markdown-title', '.js-issue-row .Link--primary',
        '.user-mention', '.author', '.user-profile-link', '[data-hovercard-type="user"]',
        '[data-hovercard-type="repository"]', '[data-hovercard-type="issue"]',
        '[data-hovercard-type="pull_request"]', '[data-testid="issue-pr-title-link"]',
        '[data-testid="issue-title-link"]', '[data-testid="issue-body"]',
        '[data-testid="issue-viewer-issue-title"]', '[data-testid="issue-viewer-issue-description"]',
        '[data-testid="issue-pr-title"]', '[data-testid="commit-title"]',
        '[data-testid="project-title"]', '[data-testid="repository-name"]',
        '[data-testid="item-title"]','[data-testid="card-title"]','[data-testid="field-value"]',
        'h3 a[href*="/issues/"]','a[href*="/issues/"] h3','a[href*="/pull/"] h3',
        '[data-testid="issue-title"]','[data-testid="project-item-title"]',
        '[data-testid="branch-name"]', '[data-testid="file-name"]', '[data-testid="file-tree"]',
        '.branch-name', '.commit-ref', '.ref-selector-button-text-container', '[class*="RefSelectorText_"]',
        '.blob-wrapper', '.file-info .Link--primary', '[data-testid="commit-row-item-message"]',
        '.react-directory-filename-column', 'a[href*="/blob/"] .css-truncate-target',
        '.js-navigation-open', '.IssueLabel', '.issue-label', '.commit-message',
        '.js-comment-container .comment-body', '.react-issue-title', '.react-issue-title a',
        '.TimelineItem-body .markdown-body', '[itemprop="description"]', '.copilot-chat-message',
        '[data-testid="chat-message"]', '[data-testid="markdown-body"]', '.Box-body .gist-file',
        '.monaco-list-row', '.react-code-view', '[data-lexical-text]', '[data-slate-string]',
        '[role="textbox"] [data-contents]', '.query-builder-token', '.query-builder-input',
        '.Box-row a[data-hovercard-type="discussion"]', '[data-testid="issue-row-title"]',
        '[data-testid="list-view-item-title"] a', 'a.Link--primary[href*="/issues/"]',
        'a.Link--primary[href*="/pull/"]', '.text-mono', '.blob-num', '.js-file-line-container'
    ].join(',');
    const cnOriginal = new WeakMap();
    const cnPersonal = new Map();
    let review = null;
    function readPersonal() {
        cnPersonal.clear();
        const data = GM.get('githubcn.personal', {});
        for (const [key, value] of Object.entries(data || {})) {
            if (typeof value === 'string' && value.trim()) cnPersonal.set(normalize(key), value);
        }
    }
    readPersonal();
    function cnTitle(title) {
        // Match UI title fragments only, leaving issue titles, repository names and handles alone.
        const path = location.pathname;
        if (/\/(?:issues|pull|discussions)\/\d+(?:\/|$)/.test(path)) {
            const item = title.match(/^(.*) · (Issue|Pull Request|Pull request|Discussion) (#\d+ · .+)$/);
            if (item) return item[1]+' · '+({Issue:'议题',Discussion:'讨论'}[item[2]] ?? '拉取请求')+' '+item[3];
            return title;
        }
        const base = title.replace(/ · GitHub$/, '');
        const tail = title.slice(base.length);
        const labelFor = k => cnPersonal.get(k) ?? (owns(CN_WORDS,k) ? CN_WORDS[k] : null);
        if (labelFor(title)) return labelFor(title);
        if (tail && labelFor(base)) return labelFor(base) + (base.endsWith(' · GitHub') ? '' : tail);
        if (/^\/(?:issues|pulls)(?:\/|$)/.test(path)) {
            const pair = base.match(/^(.+) · (Issues|Pull requests)$/);
            if (pair) return (labelFor(pair[1]) ?? pair[1]) + ' · ' + labelFor(pair[2]) + tail;
        }
        if (/^\/[^/]+\/?$/.test(path)) {
            const user = base.match(/^(.+ \/ )(Starred|Repositories|Projects|Packages|Followers|Following)$/);
            if (user) return user[1]+({Starred:'收藏',Repositories:'仓库',Projects:'项目',Packages:'软件包',Followers:'关注者',Following:'正在关注'})[user[2]]+tail;
        }
        if (base.endsWith(' · Discussions') && path.endsWith('/discussions')) return base.slice(0,-11)+'讨论'+tail;
        if (base.startsWith('Home · ') && path.endsWith('/wiki')) return '首页'+base.slice(4)+tail;
        if (/^\/[^/]+\/[^/]+\/security\/?$/.test(location.pathname) && title.startsWith('Overview · ')) {
            return (cnLookup('Security overview') ?? '安全概览') + title.slice('Overview'.length);
        }
        if (title === 'All workflows') return cnLookup(title);
        const match = title.match(/^(Agents|Actions|Create new workflow|All workflows|Agent sessions|Automation runs|Dependency graph|Views|Milestones|Labels|New issue|All Workflow Runs) (· .+)$/);
        if (!match) return null;
        const label = cnLookup(match[1]) ?? ({Agents:'智能体',Views:'视图'})[match[1]];
        return label ? label+' '+match[2] : null;
    }
    function cnLookup(key) {
        if (cnPersonal.has(key)) return cnPersonal.get(key);
        if (owns(CN_WORDS, key)) return CN_WORDS[key];
        // Only generalize punctuation on known UI sentences.
        const bare = key.replace(/(?:\.\.\.|…|[.:])$/, '');
        if (bare !== key && (cnPersonal.has(bare) || owns(CN_WORDS, bare))) {
            const target = cnPersonal.get(bare) ?? CN_WORDS[bare];
            const suffix = key.slice(bare.length);
            return target + (suffix === ':' ? '：' : suffix === '.' ? '。' : '…');
        }
        let m = key.match(/^Page ([\d,]+)(\.\.\.|…)?$/);
        if (m) return '第 '+m[1]+' 页'+(m[2]?'…':'');
        m = key.match(/^([\d,]+) (recently viewed|labels?|branch(?:es)?|tags?|releases?|discussions?|milestones?|pull requests?|pages?|reactions?|contributors?|forks?|stars?|files? changed)$/i);
        if (m) {
            const kind = m[2].toLowerCase().replace(/^branches$/, 'branch').replace(/s$/, '');
            if (kind === 'recently viewed') return '最近查看（'+m[1]+'）';
            if (kind.endsWith('changed')) return '更改了 '+m[1]+' 个文件';
            return m[1]+' '+({label:'个标签',branch:'个分支',tag:'个版本标签',release:'个发行版',discussion:'条讨论',milestone:'个里程碑','pull request':'个拉取请求',page:'个页面',reaction:'个回应',contributor:'名贡献者',fork:'个复刻',star:'个星标'})[kind];
        }
        m = key.match(/^Commits on (.+)$/);
        if (m && dateToChinese(m[1])) return dateToChinese(m[1])+'的提交';
        m = key.match(/^([\d,]+) lines? \(?([\d,]+) loc\)? · ([\d.,]+) (Bytes?|[KMGT]i?B)$/i);
        if (m) return m[1]+' 行（'+m[2]+' 行代码）· '+m[3]+' '+(/^byte/i.test(m[4])?'字节':m[4]);
        m = key.match(/^([\d,]+) CI\/CD minutes\/month$/);
        if (m) return '每月 '+m[1]+' 分钟持续集成与交付额度';
        m = key.match(/^React with (\p{Extended_Pictographic}\uFE0F?)$/u);
        if (m) return '用 '+m[1]+' 回应';
        m = key.match(/^(?:Expand |Collapse |About the ")(Needs your (?:teams' )?review|Your drafts|Waiting for review or checks|Needs action|Ready to merge|Merging)(?:" section)?$/);
        if (m) {
            const section = cnPersonal.get(m[1]) ?? CN_WORDS[m[1]];
            return key.startsWith('About') ? '关于“'+section+'”分组' : (key.startsWith('Expand')?'展开':'收起')+'“'+section+'”';
        }
        m = key.match(/^(Enable|Disable) all (private vulnerability reporting|dependency graph|Dependabot alerts|Dependabot security updates|grouped security updates|dependabot self-hosted)$/i);
        if (m) return (m[1].toLowerCase()==='enable'?'全部启用':'全部禁用')+({ 'private vulnerability reporting':'私密漏洞报告','dependency graph':'依赖关系图','dependabot alerts':'依赖漏洞警报','dependabot security updates':'依赖安全更新','grouped security updates':'分组安全更新','dependabot self-hosted':'依赖更新机器人的自托管运行器'})[m[2].toLowerCase()];
        m = key.match(/^Sort by (Relevance|Last pushed|Last updated|Name|Stars|Date created|Created|Updated) (ascending|descending)$/);
        if (m) return '按'+({Relevance:'相关性','Last pushed':'最后推送时间','Last updated':'最后更新时间',Name:'名称',Stars:'星标数','Date created':'创建时间',Created:'创建时间',Updated:'更新时间'})[m[1]]+(m[2]==='ascending'?'升序':'降序')+'排列';
        m = key.match(/^Upvote: ([\d,]+)$/);
        if (m) return '赞同：'+m[1];
        m = key.match(/^Go to tab (\d+)$/);
        if (m) return '转到第 '+m[1]+' 个选项卡';
        m = key.match(/^Auto[- ]refresh\s*:\s*(\d+)\s*(s|m|h|seconds?|minutes?|hours?)$/i);
        if (m) return '自动刷新：' + m[1] + ' ' + ({s:'秒',m:'分钟',h:'小时'})[m[2][0].toLowerCase()];
        m = key.match(/^Every (\d+) (seconds?|minutes?|hours?)$/i);
        if (m) return '每 ' + m[1] + ' ' + ({s:'秒',m:'分钟',h:'小时'})[m[2][0].toLowerCase()];
        m = key.match(/^([\d,]+) runs?$/i);
        if (m) return m[1]+' 条运行记录';
        m = key.match(/^([\d,]+) (workflow runs?|workflows?|agent sessions?|jobs?|artifacts?|issues?|pull requests?|results?|projects?|repositories|repository|notifications?|comments?|commits?|checks?)$/i);
        if (m) {
            const noun = m[2].toLowerCase().replace(/ies$/, 'y').replace(/s$/, '');
            return m[1] + ' ' + ({'workflow run':'条工作流运行记录',workflow:'个工作流','agent session':'个智能体会话',job:'个任务',artifact:'个构建产物',issue:'个议题','pull request':'个拉取请求',result:'条结果',project:'个项目',repository:'个仓库',notification:'条通知',comment:'条评论',commit:'次提交',check:'项检查'})[noun];
        }
        m = key.match(/^(Actions|Issues|Pull requests|Projects|Agent sessions|Workflows|Notifications) (\(?[\d,]+\+?\)?)$/);
        if (m) return (cnLookup(m[1]) ?? lookup(m[1]) ?? m[1]) + ' ' + m[2];
        m = key.match(/^The owner of this repository has not (?:yet )?enabled the dependency graph\. Once enabled, you can track this repository's dependencies\.?$/);
        if (m) return '仓库所有者尚未启用依赖关系图。启用后，你可以跟踪此仓库的依赖项。';
        return null;
    }

    const statusNames = new Map(Object.entries({
        draft:'草案', backlog:'待规划', todo:'待办', 'to do':'待办', ready:'就绪',
        'in progress':'进行中', 'in review':'审核中', blocked:'受阻', done:'已完成',
        completed:'已完成', 'not planned':'未计划', duplicate:'重复'
    }));
    const fieldNames = new Map(Object.entries({
        Title:'标题', Assignees:'负责人', Status:'状态', Type:'类型', Labels:'标签',
        Repository:'仓库', Milestone:'里程碑', Reviewers:'审查者', Priority:'优先级',
        Iteration:'迭代', Size:'规模', Estimate:'估算', 'Issue type':'议题类型',
        'Start date':'开始日期','Target date':'目标日期','End date':'结束日期',
        'Linked pull requests':'关联的拉取请求','Sub-issues progress':'子议题进度',
        'Parent issue':'父议题','Blocked by':'受阻于','Is blocking':'正在阻塞'
    }));
    const statusControl = '[class*="HeaderState"],[data-testid*="status" i],[data-field-name="Status"],button:is([aria-label^="Status:"],[aria-label^="状态："]),[role=menuitemradio],[role=option],[role=tooltip]';
    const projectValue = '[role=gridcell],[role=cell][aria-colindex],[data-testid="custom-field-value"],[data-testid="group-name"],[class*="GroupTitle"],h2[class*="Title__"],[role=tablist] [role=tab]';
    const projectPage = () => /^\/(?:users|orgs)\/[^/]+\/projects\/\d+(?:\/|$)/.test(location.pathname);
    const trackerPage = () => /^\/(?:[^/]+\/[^/]+\/)?(?:issues|projects|milestones|labels)(?:\/|$)/.test(location.pathname) || /[?&]tab=projects\b/.test(location.search);
    const statusName = key => cnPersonal.get(key) ?? statusNames.get(key.toLowerCase());
    const fieldName = key => cnPersonal.get(key) ?? fieldNames.get(key) ?? key;
    const taskControl = 'button[class*="TaskList"][aria-label^="Move "],button[data-testid^="tasklist-item-"][aria-label^="Open "][aria-label$=" task options"]';
    const statusIcon = 'svg[aria-label]:is([class*="IssueStatusIcon"],.octicon-issue-opened,.octicon-issue-closed,[role=img])';
    function projectValueLabel(key,el) {
        if (el.closest('[role=tab]') && key==='New view') return cnLookup(key);
        if (el.closest('[data-field-name="Status"],[data-testid*="status" i],h2[class*="Title__"]')) return statusName(key);
        const cell=el.closest('[role=gridcell],[role=cell]');
        const index=cell?.getAttribute('aria-colindex');
        if (!cell || !/^\d+$/.test(index) || !statusNames.has(key.toLowerCase())) return null;
        const header=cell.closest('[role=grid]')?.querySelector('[role=columnheader][aria-colindex="'+index+'"]');
        if (/^(?:Status|状态)$/.test(header?.textContent.trim())) return statusName(key);
        return null;
    }
    function trackerLabel(key,el) {
        let m = key.match(/^Status: (.+)$/);
        if (m) return '状态：'+(statusName(m[1]) ?? m[1]);
        m = key.match(/^View options for (.+)$/);
        if (m) return '视图选项：'+m[1];
        m = key.match(/^(.+) column options$/);
        if (m) return fieldName(m[1])+'列选项';
        m = key.match(/^Workflows \(([\d,]+) enabled\)$/);
        if (m) return '工作流（已启用 '+m[1]+' 个）';
        m = key.match(/^([\d,]+) (matching items?|archived items?|items?|sub-issues?|open issues?|closed issues?)$/);
        if (m) return m[1]+' '+({'matching item':'个匹配的条目','archived item':'个归档条目',item:'个条目','sub-issue':'个子议题','open issue':'个未关闭的议题','closed issue':'个已关闭的议题'})[m[2].replace(/s$/,'')];
        m = key.match(/^(Is blocking|Blocked by|Is blocked by) \(([\d,]+)\)$/);
        if (m) return cnLookup(m[1])+'（'+m[2]+'）';
        if (el?.closest(statusControl) || el?.matches(statusIcon)) return statusName(key);
    }
    // Dynamic labels can contain names or search text. Never cache these fragments as dictionary terms.
    function cnAttribute(raw,el,name) {
        const key = normalize(raw);
        if (projectPage() && el?.closest(projectValue) && (name==='title' || name==='aria-label') &&
            key===normalize(el.textContent)) return projectValueLabel(key,el);
        if (cnPersonal.has(key)) return cnPersonal.get(key);
        if (trackerPage()) {
            const label = trackerLabel(key,el);
            if (label) return label;
            const prefix = key.match(/^(Milestone: |Select: |More options for )(.+)$/);
            if (prefix) return ({'Milestone: ':'里程碑：','Select: ':'选择：','More options for ':'更多选项：'})[prefix[1]]+prefix[2];
            const mention = key.match(/^([\w-]+) mentioned this$/);
            if (mention) return mention[1]+' 提到了此议题';
            if (name==='aria-label' && el?.closest('[class*="PinnedIssue"],[data-testid*="pinned-issue"],[aria-label*="置顶议题"]')) {
                const pin = key.match(/^(Move|View) (.+)$/);
                if (pin) return (pin[1]==='Move'?'移动：':'查看：')+pin[2];
            }
        }
        let m = key.match(/^Filter by (author|assignee|age|label|milestone|project|reviewer|state|status|type)(?:\:?\s+(.+))?$/i);
        if (m) {
            const type=m[1].toLowerCase();
            const name=({author:'作者',assignee:'负责人',age:'时间范围',label:'标签',milestone:'里程碑',project:'项目',reviewer:'审查者',state:'状态',status:'状态',type:'类型'})[type];
            let value=m[2];
            if (value && type==='status') value=statusName(value) ?? value;
            if (value && ['age','state'].includes(type)) value=translate(value) ?? value;
            return '按'+name+'筛选'+(value?'：'+value:'');
        }
        m = key.match(/^(Use suggested repository name |Choose hash algorithm: |Home location: |Topic: |Breadcrumbs |Insights: )(.+)$/);
        if (m) return ({'Use suggested repository name ':'使用建议的仓库名称：','Choose hash algorithm: ':'选择哈希算法：','Home location: ':'所在地：','Topic: ':'主题：','Breadcrumbs ':'面包屑导航：','Insights: ':'洞察：'})[m[1]]+m[2];
        m = key.match(/^(.+), Owner \(Required\)$/);
        if (m) return m[1]+'，所有者（必填）';
        m = key.match(/^([\w.+#-]+(?: [\w.+#-]+){0,4}) language$/);
        if (m) return '语言：'+m[1];
        m = key.match(/^([\w./-]+) branch$/);
        if (m && !/^(?:New|Create|Default|Switch|Choose|Compare|Delete|Select|Rename|Current|Update|Protect|Source|Target|Find|Base|Head|Filter|Active|Stale|Merge|Restore)$/i.test(m[1])) return '分支：'+m[1];
        m = key.match(/^Actions for ([\w.-]+)'s comment(?:, (.+))?$/);
        if (m) {
            const stamp=m[2]?.replace(/^(\d+:\d+) (AM|PM) (today|yesterday)$/,(_,time,period,day)=>
                (day==='today'?'今天':'昨天')+(period==='AM'?'上午':'下午')+' '+time);
            return m[1]+' 的评论操作'+(stamp?'，'+stamp:'');
        }
        m = key.match(/^(.+) \((author|participant|category)\)$/);
        if (m) return m[1]+'（'+({author:'作者',participant:'参与者',category:'分类'})[m[2]]+'）';
        m = key.match(/^Structure for (.+)$/);
        if (m) return '页面结构：'+m[1];
        m = key.match(/^(.+), \((File|Directory|Folder)\)$/);
        if (m) return m[1]+'（'+(m[2]==='File'?'文件':'目录')+'）';
        m = key.match(/^(.+) content, created by ([\w-]+) on (.+)\.$/);
        if (m) return m[1]+' 的内容，由 '+m[2]+' 创建于 '+m[3].replace(' today',' 今天')+'。';
        m = key.match(/^Label: (Public|Private|Internal|Public template|GitHub Sponsor|Verified)$/);
        if (m) return '标签：'+({Public:'公开',Private:'私有',Internal:'内部','Public template':'公开模板','GitHub Sponsor':'GitHub 赞助者',Verified:'已验证'})[m[1]];
        m = key.match(/^More information about (.+)$/);
        if (m) return '详细了解'+(cnLookup(m[1]) ?? lookup(m[1]) ?? m[1]);
        m = key.match(/^(completed successfully|currently running|skipped|failed|cancelled|queued|waiting for another serialized run to finish): Run ([\d,]+) of (.+)$/i);
        if (m) return ({'completed successfully':'成功','currently running':'正在运行',skipped:'已跳过',failed:'失败',cancelled:'已取消',queued:'排队中','waiting for another serialized run to finish':'等待前一个任务结束'})[m[1].toLowerCase()]+'：第 '+m[2]+' 次运行 · '+m[3];
        m = key.match(/^(thumbs up|thumbs down|laugh|hooray|confused|heart|rocket|eyes) \((\d+)\): (.+)$/);
        if (m) return cnReaction[m[1]]+'（'+m[2]+'）：'+m[3];
        m = key.match(/^(.+) reacted with (thumbs up|thumbs down|laugh|hooray|confused|heart|rocket|eyes) emoji$/);
        if (m) return m[1]+' 用“'+cnReaction[m[2]]+'”回应';
        return translateAttrValue(raw);
    }
    const cnReaction = {'thumbs up':'赞','thumbs down':'踩',laugh:'大笑',hooray:'庆祝',confused:'困惑',heart:'爱心',rocket:'火箭',eyes:'关注'};

    // Narrow exceptions inside protected containers. Never translate the container itself.
    const hiddenFilter = ':is(button,a,[role=button]) > span:is([class*="VisuallyHidden"],.sr-only)';
    const issueControls = '[data-testid=issue-body] :is(button,button span,[class*="Tooltip"],[class*="ActivityHeader"] span)';
    const interfaceSelector = [
        issueControls,
        hiddenFilter,'kbd[data-testid=keybinding-hint] span[class*="VisuallyHidden"]',
        '[data-testid=blob-size] span','nav[data-testid=breadcrumbs] h2.sr-only',
        '[data-testid=issue-body] h2.sr-only','[data-testid=issue-body] span.sr-only',
        '.QueryBuilder label.FormControl-label','input[placeholder="Search or filter runs"]','input[aria-label="Search automation runs"]'
    ].join(',');
    function cnProtectedText(node) {
        const key = node.data.trim();
        if (!node.parentElement || !/^(?:opened|Last edited by|Create sub-issue|Add sub-issue|Add existing issue|View more sub-issue options|Add artifact|Issue body actions|Filter by (?:author|assignee|label|milestone|project|reviewer|state|status|type))$/.test(key)) return;
        const parent = node.parentElement;
        if (parent.closest('code,pre,.comment-body,.markdown-body,[contenteditable],[translate=no],.notranslate')) return;
        if (key.startsWith('Filter by ')) {
            if (!parent.matches(hiddenFilter)) return;
            const out = cnAttribute(node.data);
            if (out) node.data = out+' ';
        } else if (parent.matches(issueControls) && !parent.closest('.author,[data-hovercard-type]')) {
            if (key === 'opened') {
                if (parent.closest('[class*="ActivityHeader"]')) node.data = (cnPersonal.get(key) ?? '创建于')+' ';
            } else if (key === 'Last edited by') {
                node.data = cnLookup(key);
            } else if (!parent.childElementCount) {
                const out = translateTextValue(node.data);
                if (out && out !== node.data) node.data = out;
            }
        }
    }
    const protectedLabels = [
        statusIcon,taskControl,'[aria-label^="Status: "]','[aria-label^="Select: "]',
        '[aria-label^="Milestone: "]','[aria-label^="More options for "]','[aria-label$=" mentioned this"]',
        '[class*="PinnedIssue"] [aria-label^="Move "]','[class*="PinnedIssue"] [aria-label^="View "]',
        '[aria-label="File Tree Navigation"]','[aria-label="file content"]','[aria-label="Open pull request"]',
        '[aria-label="Published advisory"]','[aria-label="Verified commit signature"]',
        '[aria-label="View commit history for this file."]','[aria-label="Go to Branches page"]',
        '[aria-label="Go to Tags page"]','[aria-label^="Actions for "]','[aria-label$=", (File)"]',
        '[aria-label$=", (Directory)"]','[aria-label^="Filter by "]','[aria-label^="Show commit message"]',
        '[aria-label^="Hide commit message"]',
        '[aria-label$=" emoji"]','[aria-label^="Use suggested repository name "]'
    ].join(',');
    function cnInterface(root) {
        if (!S.enabled || !root?.querySelectorAll) return;
        const fix = el => {
            if (el.matches(taskControl) && !el.closest('pre,code,[contenteditable],[translate=no],.notranslate')) {
                const value=el.getAttribute('aria-label');
                el.setAttribute('aria-label',value.replace(/^Move (.+)$/,'移动任务：$1').replace(/^Open (.+) task options$/,'打开任务选项：$1'));
                return;
            }
            if (el.closest('pre,code,.markdown-body,.comment-body,[contenteditable],[translate=no],.notranslate')) return;
            if (el.matches(statusIcon)) {
                const out=statusName(el.getAttribute('aria-label'));
                if (trackerPage() && out && out!==el.getAttribute('aria-label')) el.setAttribute('aria-label',out);
                return;
            }
            if (el.localName === 'input') {
                for (const name of ['placeholder','aria-label']) {
                    const value = el.getAttribute(name);
                    if (value === 'Search or filter runs' || value === 'Search automation runs') el.setAttribute(name,cnLookup(value));
                }
            }
            if (el.matches(protectedLabels)) {
                const out = cnAttribute(el.getAttribute('aria-label'),el,'aria-label');
                if (out && out !== el.getAttribute('aria-label')) el.setAttribute('aria-label',out);
                if (!el.matches(interfaceSelector)) return;
            }
            if (el.matches(issueControls)) {
                for (const child of el.childNodes) if (child.nodeType === 3) cnProtectedText(child);
            }
            if (el.childElementCount) return;
            if (el.matches('span.sr-only') && el.firstChild?.nodeType === 3 && el.firstChild.data.trim() === 'Reacted by') {
                el.firstChild.data = '回应者：';
                return;
            }
            const node = el.firstChild;
            if (node?.nodeType !== 3 || node !== el.lastChild) return;
            if (el.matches(hiddenFilter)) cnProtectedText(node);
            const key = normalize(node.data);
            if (!/^(?:Description|Breadcrumbs|React with .+|Reacted by|forward slash|question mark|Search automation runs|Search all (?:discussions|dependencies|projects|issues)|[\d,]+ lines? \([\d,]+ loc\) · [\d.,]+ (?:Bytes?|[KMGT]i?B))$/.test(key)) return;
            const translated = translateTextValue(node.data);
            if (translated && translated !== node.data) node.data = translated;
        };
        const selector = interfaceSelector+','+protectedLabels;
        if (root.matches?.(selector)) fix(root);
        if (root.childElementCount) for (const el of root.querySelectorAll(selector)) fix(el);
    }
    function cnText(node, parent) {
        if (parent.localName === 'span' && parent.parentElement && /^\s*\d+\s*[smh]\s*$/i.test(node.data)) {
            cnSplit(parent.parentElement);
        }
        const last = cnOriginal.get(node);
        if (last && last[1] === node.data) return null;
        if (parent.closest('a[href*="/tree/"],a[href*="/blob/"],a[href*="/commit/"]') &&
            !parent.closest('nav, [role=menu], [role=button]')) return null;
        const raw = node.data;
        if (!raw || raw.length > CFG.MAX_TEXT) return null;
        if (parent.matches('option:not([value])')) return null;
        // React can render the number and its unit separately. Leave the live counter intact.
        if (/^\s*runs?\s*$/.test(raw) && /\/agents\/automation-runs\/?$/.test(location.pathname)) {
            const count = /^\s*[\d,]+\s*runs?\s*$/;
            if (count.test(parent.textContent) || count.test(parent.parentElement?.textContent)) {
                return raw.replace(/runs?/, '条运行记录');
            }
        }
        if (parent.id === 'types-collapsed-button-description') {
            if (raw.trim()==='Change the') return '更改';
            if (raw.trim()==='type filter') return '类型筛选条件';
        }
        if (parent.matches('.sr-only,[class*="VisuallyHidden"]') && raw.includes(' reacted with ')) return cnAttribute(raw);
        if (raw.trim()==='Blank' && location.pathname.startsWith('/codespaces')) return '空白模板';
        if (raw.trim()==='opened' && parent.closest('[class*="activityHeader_"]')) return '创建于 ';
        if (raw.trim()==='Added' && location.pathname.endsWith('/community')) return '已添加';
        if (raw.trim()==='Tag' && /\/releases\b/.test(location.pathname)) return '版本标签';
        if (raw.trim()==='Loading' && parent.matches('.sr-only,[role=status]')) return '正在加载';
        if (raw.trim() === 'Type' && parent.closest('button')?.querySelector('kbd')) return '请按 ';
        if (trackerPage() && LATIN_RE.test(raw)) {
            const key=normalize(raw);
            const project=projectPage();
            if (project && parent.closest(projectValue) && !parent.closest('[role=menu]')) return projectValueLabel(key,parent);
            let label=trackerLabel(key,parent);
            if (key.startsWith('on ')) label=dateToChinese(key.slice(3));
            if (!label && fieldNames.has(key) && parent.closest('h2,h3,h4,button,[role=columnheader],[role=menuitem],[role=option],label')) label=fieldName(key);
            if (!label && project) label=({Board:'看板',Table:'表格',Roadmap:'路线图',Layout:'布局',Fields:'字段',Iteration:'迭代',Priority:'优先级'})[key];
            if (!label && key==='React' && parent.closest('button,[role=tooltip]')) label='添加表情回应';
            if (!label && key==='Header' && parent.matches('h2,h3,.sr-only')) label='页眉';
            if (typeof label==='string') return raw.replace(raw.trim(),()=>cnPersonal.get(key) ?? label);
        }
        if (/^\s*[.,]\s*$/.test(raw) && node.previousSibling?.nodeType === 1 &&
            /依赖项$/.test(node.previousSibling.textContent)) return '。';
        return translateTextValue(raw);
    }

    // Preserve the original element and listeners when GitHub splits a prompt into spans.
    function cnSplit(el) {
        if (!S.enabled || !el.childElementCount || el.childElementCount > 6 ||
            !el.matches('button,[role=button],a,span,label,h1,h2,h3,h4,p,summary,[role=tooltip]') ||
            el.isContentEditable || el.closest('[role=textbox],.QueryBuilder,a[href*="/tree/"],a[href*="/blob/"]') ||
            el.querySelector(':scope > :not(span,b,strong,em,small,svg)')) return;
        if (el.querySelector('input,textarea,code,pre,[contenteditable],[translate=no],.notranslate,a,button')) return;
        let nodes = [];
        for (const n of el.childNodes) {
            if (n.nodeType === 3) nodes.push(n);
            else if (n.nodeType === 1 && n.localName !== 'svg') {
                if (n.childElementCount || isIgnoredElement(n)) return;
                nodes.push(...Array.from(n.childNodes).filter(x => x.nodeType === 3));
            }
        }
        if (nodes.length < 2) return;
        let all = normalize(nodes.map(n => n.data).join(''));
        const refresh = all.match(/^(?:Auto[- ]refresh|自动刷新)\s*[:：]\s*(\d+)\s*([smh])$/i);
        if (refresh) {
            // A counter may update its own text without refreshing the label.
            for (const node of nodes) {
                const text = node.data.replace(/Auto[- ]refresh\s*:?/i,'自动刷新：')
                    .replace(/^(\s*):/, '$1：').replace(/(\d*)\s*([smh])\s*$/i, (_, n, unit) =>
                        n + ' ' + ({s:'秒',m:'分钟',h:'小时'})[unit.toLowerCase()]);
                if (text !== node.data) node.data = text;
            }
            return;
        }
        const words = nodes.filter(n => n.data.trim());
        if (words.length < 2 || !/^[a-z]/i.test(all) || all.length > 180 || !S.enabled) return;
        // Keep separate semantic fragments, including any links, as separate targets.
        if (words.length === 2) {
            const exact = cnPersonal.get(all) ?? (owns(CN_WORDS,all) ? CN_WORDS[all] : null);
            if (!exact || !CJK_RE.test(exact) || words.some(n=>/\d/.test(n.data))) return;
            const parts = {
                'Get started with agents':['开始使用','智能体'],
                'Give Copilot a background task to work on':['让 Copilot','执行后台任务'],
                'No workflows found':['未找到','工作流'],
                'Create a private view':['创建','私有视图'],
                'Create a shared view':['创建','共享视图']
            }[all];
            if (parts && !cnPersonal.has(all)) words.forEach((n,i) => { n.data = parts[i]; });
        }
    }

    const reviewText = 'button,summary,label,nav a,[role=button],[role=tab],[role=menuitem],[role=menuitemradio],[role=menuitemcheckbox],[role=option],[role=columnheader],[role=tooltip],tool-tip,[class*="Tooltip"],h1,h2,h3,h4,[role=heading],.blankslate p,[role=status],[role=alert],[role=dialog] p,[role=alertdialog] p';
    const reviewAttrs = ['title','aria-label','aria-description','placeholder','aria-placeholder','data-placeholder','data-tooltip','data-empty-text'];
    const reviewSelector = [reviewText,...reviewAttrs.map(a=>'['+a+']')].join(',');
    const reviewPrivate = '[contenteditable],[role=textbox],.QueryBuilder,[data-testid=breadcrumbs],[data-testid=query-builder],[data-hovercard-type],a[href*="/issues/"],a[href*="/pull/"],[data-testid*="title" i],.IssueLabel,.issue-label,[data-testid*="custom-field"],[data-testid*="field-value"]';
    function candidates() {
        const found = new Map();
        const project=projectPage();
        function add(el, raw) {
            const key = normalize(raw);
            if (!key || key.length > 125 || shouldSkipText(key) || /[<>{}@/\\]|[0-9a-f]{12}|[\w-]{24,}/i.test(key) ||
                !/^(?:[\d,]+ )?[a-z]/i.test(key) || /^(?:GitHub|GitHub Copilot|Copilot|Markdown|Dependabot|Git)$/i.test(key) ||
                /^(?:Select:|Milestone:|Actions for |More options for |View options for |Filter by \w+[: ]|Move |Open .+ task options|[\w.-]+ mentioned this)/i.test(key) ||
                (found.size>=250 && !found.has(key))) return;
            if (!found.has(key)) found.set(key, new Set());
            found.get(key).add(el);
        }
        for (const el of document.querySelectorAll(reviewSelector)) {
            if (isInIgnored(el) || el.closest(reviewPrivate+', [aria-hidden=true],[hidden], [inert]') ||
                (project && el.closest(projectValue)) || !el.getClientRects().length || getComputedStyle(el).visibility!=='visible') continue;
            if (el.querySelector(reviewPrivate+',code,pre,.markdown-body,.comment-body,[translate=no],.notranslate')) continue;
            if (el.matches(reviewText) && !el.querySelector('input,textarea')) add(el, el.innerText);
            for (const a of reviewAttrs) add(el, el.getAttribute(a));
        }
        return found;
    }
    function closeReview() {
        if (!review) return;
        review.stop();
        for (const el of review.marks) el.removeAttribute('data-githubcn-miss');
        review.panel.remove();
        review = null;
    }
    function openReview() {
        closeReview();
        const found = new Map();
        const panel = document.createElement('aside');
        panel.dataset.githubcnPanel = '';
        const root = panel.attachShadow({mode:'closed'});
        const marks = new Set();
        const make = (tag, label, parent=root) => {
            const child = document.createElement(tag);
            child.textContent = label;
            parent.append(child);
            return child;
        };
        make('style', ':host{all:initial;position:fixed;z-index:2147483647;right:18px;bottom:18px;width:min(390px,92vw);max-height:80vh;overflow:auto;background:#fff;color:#1f2937;border:1px solid #bdc9d7;border-radius:14px;box-shadow:0 8px 38px #14274433;padding:16px;box-sizing:border-box;font:14px/1.55 system-ui,sans-serif}h2{margin:0;font-size:17px}p{margin:6px 0;color:#475569}button{border:1px solid #ccd5df;margin:4px 5px 4px 0;border-radius:6px;padding:5px 9px;background:#f6f8fa;color:#193958;cursor:pointer}button:hover,button:focus{border-color:#0969da}div{max-height:25vh;overflow:auto;margin:8px 0;border-block:1px solid #e2e8f0}div button{display:block;text-align:left;border:none;background:none;overflow-wrap:anywhere}textarea{box-sizing:border-box;width:100%;min-height:84px;color:#172236;background:#fafbfd;border:1px solid #b7c6d5;border-radius:6px;padding:6px}');
        const button = (name,fn,parent=root) => {
            const b=make('button',name,parent); b.type='button'; b.onclick=fn; return b;
        };
        make('h2', 'GitHubCN · 漏翻检查');
        const count=make('p','');
        make('p','展开菜单或悬停查看提示，候选会自动更新。点击定位，导出前请检查私人信息。');
        let highlight=false;
        const mark=el=>{ el.setAttribute('data-githubcn-miss',''); marks.add(el); };
        function unmark() {
            for (const el of marks) el.removeAttribute('data-githubcn-miss');
            marks.clear();
        }
        button('切换高亮', () => {
            highlight=!marks.size && !highlight;
            unmark();
            if (highlight) for (const group of found.values()) group.forEach(mark);
        });
        button('重新扫描',()=>{ found.clear(); list.replaceChildren(); unmark(); scan(); });
        button('导出 JSON', () => {
            const json=JSON.stringify(Array.from(found.keys()), null, 2);
            const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
            const a=document.createElement('a'); a.href=url; a.download='GitHubCN-待核对.json';
            a.click(); window.setTimeout(()=>URL.revokeObjectURL(url),2000);
        });
        button('关闭',closeReview);
        const list=make('div','');
        function scan() {
            const visible=candidates();
            const active=new Set();
            for (const key of visible.keys()) {
                if (found.has(key) || found.size>=250) continue;
                found.set(key,new Set());
                button(key,()=>{
                    const el=found.get(key)?.values().next().value;
                    if (!el?.isConnected) return;
                    el.scrollIntoView({block:'center'});
                    mark(el);
                },list);
            }
            let i=0, shown=0;
            for (const key of found.keys()) {
                const group=visible.get(key);
                found.set(key,group ?? new Set());
                const row=list.children[i++];
                if (row.disabled!==!group) {
                    row.disabled=!group;
                    row.textContent=group ? key : key+'（已收起）';
                }
                if (group) {
                    shown++;
                    for (const el of group) active.add(el);
                }
            }
            for (const el of marks) if (!active.has(el)) { el.removeAttribute('data-githubcn-miss'); marks.delete(el); }
            if (highlight) active.forEach(mark);
            count.textContent='当前可见 '+shown+' 条，累计 '+found.size+' 条'+(found.size>=250?'（已达上限，请重新扫描）':'');
        }
        make('strong','个人词条');
        make('p','每行一条，格式为英文=中文。删除某行可恢复默认译文。');
        const field=make('textarea',''); field.setAttribute('aria-label','个人词条');
        field.placeholder='Search runs=搜索运行记录';
        field.value=Array.from(cnPersonal,([a,b])=>a+'='+b).join('\n');
        const status=make('p','');
        button('保存个人词条', ()=>{
            const items=Object.create(null);
            for (const line of field.value.split(/\r?\n/)) {
                if (!line.trim()) continue;
                const i=line.indexOf('='), key=normalize(line.slice(0,i)), value=line.slice(i+1).trim();
                if (i<1 || !key || !value || !LATIN_RE.test(key) || !CJK_RE.test(value) || key.length>300 || value.length>500) {
                    status.textContent='请检查这一行：'+line.slice(0,48); return;
                }
                items[key]=value;
            }
            if (!GM.set('githubcn.personal',items)) {status.textContent='保存失败，请检查油猴权限。'; return;}
            readPersonal(); S.cache.clear(); sweep(true);
            status.textContent='已保存。刷新页面后，已译内容也会使用新词条。';
        });
        make('p','版本 '+META.v+' · 增强词条 '+Object.keys(CN_WORDS).length+' · 上游 '+S.dict.m.v);
        document.body.append(panel);
        let timer;
        const observer=new MutationObserver(()=>{
            if (!panel.isConnected) { closeReview(); return; }
            if (!timer) timer=setTimeout(()=>{ timer=null; scan(); },80);
        });
        review={panel,marks,stop(){
            observer.disconnect();
            clearTimeout(timer);
            found.clear();
        }};
        scan();
        observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,
            attributeFilter:[...reviewAttrs,'role','hidden','aria-hidden','open','class','style']});
    }
    function cnMenus(add) {
        add('GitHubCN · 检查漏翻与个人词条',openReview);
        add('GitHubCN · 查看版本',()=>window.alert('GitHubCN '+META.v+'\n增强词条 '+Object.keys(CN_WORDS).length+'\n个人词条 '+cnPersonal.size+'\n上游词库 '+S.dict.m.v));
    }
    function styleReview() {
        GM.style('[data-githubcn-miss]{outline:2px dashed #e56b10!important;outline-offset:2px!important}');
    }
    if (document.documentElement) styleReview();
    else document.addEventListener('DOMContentLoaded', styleReview, {once:true});
