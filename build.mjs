import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Script } from 'node:vm';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const read = file => readFileSync(file, 'utf8');
const original = read('upstream/fvsonar-2.0.5.user.js');
if (createHash('sha256').update(original).digest('hex') !==
    '82c82b0336dfd3e0b107eedb8ed8e2e2917671907efd46dfa2c7e41aa0c7e389')
  throw Error('基线文件变化，请先核对上游版本与补丁。');
const phrases = Object.create(null);
for (const line of read('src/ui.txt').split(/\r?\n/)) {
  if (!line || line.startsWith('#')) continue;
  const [key, value, extra] = line.split('=');
  if (!key || !value || extra != null || key in phrases) throw Error(line);
  phrases[key] = value;
}
const cn = {...JSON.parse(read('src/upstream-additions.json')),
            ...JSON.parse(read('src/supplement.json')), ...phrases};
let output = original.replaceAll('\r\n','\n');
function section(from, to, code) {
  const i = output.indexOf(from), j = output.indexOf(to, i + from.length);
  if (i < 0 || j < 0) throw Error(from);
  output = output.slice(0, i) + code.trimEnd() + '\n' + output.slice(j);
}
function edit(from,to) {
  if (!output.includes(from)) throw Error(from);
  output = output.replaceAll(from, () => to);
}

const header=read('src/header.txt');
const version=header.match(/@version\s+([\d.]+)/)[1];
section('// @name ', '// @match ', header);
edit('const META = {"v":"2.0.5"', 'const META = {"v":"'+version+'"');
edit("title: 'GitHub 汉化脚本'", "title: 'GitHubCN 中文增强版'");
edit('// @grant        GM_setClipboard\n','');
section('        clipboard(text) {', '        http(', '');
edit("'ghc2:'", "'githubcn:'");
edit("url: url,\n            timeout:", "url: url,\n            anonymous: true,\n            timeout:");
edit('const ignore = [CFG.HARD_IGNORE]', 'const ignore = [CFG.HARD_IGNORE, CN_PROTECT]');
edit('const out = translateAttrValue(value);', 'const out = cnAttribute(value, el, name);');
edit('applySelectors();', 'applySelectors();\n        cnInterface(document.body);');
edit('roots.forEach(traverse);', 'roots.forEach(traverse);\n            roots.forEach(cnInterface);');
// GitHub can replace a label inside an ignored link or issue body without inserting an element.
edit('const t = m.target;\n                if (t && t.nodeType === 3',
     'const t = m.target;\n                if (t.nodeType === 3) cnProtectedText(t);\n                if (t && t.nodeType === 3');
edit('if (n.parentElement && !isInIgnored(n.parentElement)) texts.add(n);',
     'cnProtectedText(n);\n                        if (n.parentElement && !isInIgnored(n.parentElement)) texts.add(n);');
edit('if (m.target && m.target.nodeType === 1 && !isInIgnored(m.target)) attrs.add(m.target);',
     "if (m.target && m.target.nodeType === 1 && !isInIgnored(m.target)) attrs.add(m.target);\n                if ((m.attributeName === 'value' || m.attributeName === 'type') && m.target.matches(submitSelector)) cnInterface(m.target);\n                else if ((m.attributeName === 'alt' || (!attrs.has(m.target) && ['aria-label','title'].includes(m.attributeName))) && m.target.matches(protectedLabels)) cnInterface(m.target);");
edit("'data-visible-text', 'label', 'value'", "'data-visible-text', 'label', 'value', 'alt', 'type'");
edit("'data-visible-text', 'label'", "'data-visible-text', 'data-placeholder', 'data-tooltip', 'aria-placeholder', 'data-empty-text', 'label'");
edit('let out = lookup(core);','let out = cnLookup(core) ?? lookup(core);');
edit('let out = owns(S.titleStatic, title) ? S.titleStatic[title] : null;',
  'let out = cnTitle(title) ?? (owns(S.titleStatic, title) ? S.titleStatic[title] : null);');
edit("if (out == null && S.collectMissing) recordMissing(core);", '');
edit("if (type === 'button' || type === 'submit' || type === 'reset')", "if (type === 'button' || type === 'reset')");
edit('if (list[j].textContent !== text) list[j].textContent = text;',
     'if (!isInIgnored(list[j]) && !list[j].children.length && !CJK_RE.test(list[j].textContent) && list[j].textContent !== text) list[j].textContent = text;');
edit('if (roots.has(parent))', 'if (allAdded.has(parent))');
edit('if (!isInIgnored(list[j])', "if (!list[j].matches('option:not([value])') && !isInIgnored(list[j])");
edit('const roots = new Set();', 'const roots = new Set();\n            const allAdded = new Set(added);');
edit('characterData: true });', 'characterData: true, attributes: true, attributeFilter: CFG.ATTR_WATCH });');
edit('if (!root || S.observedShadow.has(root)) return;', 'if (!root) return;\n        if (S.observedShadow.has(root)) { traverse(root); return; }');
edit('S.lastUrl = location.href;\n        buildContext', 'closeReview();\n        S.lastUrl = location.href;\n        buildContext');
edit('if (el.localName === \'relative-time\'', 'cnSplit(el);\n        if (el.localName === \'relative-time\'');
edit('texts.forEach(handleText);', 'texts.forEach(handleText);\n        for (const t of texts) if (t.parentElement) cnSplit(t.parentElement);');
edit('const out = translateTextValue(node.data);','const out = cnText(node, parent);');
edit('if (out != null && out !== node.data) node.data = out;',
     'if (out != null && out !== node.data) { cnOriginal.set(node, [node.data, out]); node.data = out; }');
edit('if (!el.hasAttribute || !el.hasAttribute(name)) continue;',
     "if (!el.hasAttribute || !el.hasAttribute(name) || (name === 'label' && el.hasAttribute('value') === false && el.localName === 'option')) continue;");
edit("if (parent.localName === 'textarea' || parent.isContentEditable) return;",
     "if (parent.localName === 'textarea' || parent.isContentEditable || parent.closest('[contenteditable]:not([contenteditable=false]),[role=textbox],.query-builder-input,[data-testid=query-builder]') || (parent.closest('.QueryBuilder') && !parent.matches('label.FormControl-label'))) return;");
edit("'.QueryBuilder', '[data-testid=\"query-builder\"]', '#qb-input-query'", "'.QueryBuilder-ListItem-text .search-match'");
edit('if (d.o && Array.isArray(d.o.ignoreExtra)) ignore.push.apply(ignore, d.o.ignoreExtra);',
     "if (d.o && Array.isArray(d.o.ignoreExtra)) ignore.push.apply(ignore, d.o.ignoreExtra.filter(keepIgnore));");
section('    function recordMissing(', '    /* =========================== MutationObserver', '');
section("        add((S.collectMissing", "        add('🧹", "        cnMenus(add);");
section('        S.collectMissing = GM.get(', '        buildContext(pickPageType());', '');
section('            if (!S.missing.size)', '        // 词库在线更新', '        }, { once: true });');
edit('        missing: new Map(),\n','');
edit('        collectMissing: false,\n','');
edit("    // document-start 时", '    const CN_WORDS = '+JSON.stringify(cn)+';\n'+
     read('src/enhance.js')+'\n    // document-start 时');
new Script(output);
writeFileSync('GitHubCN.user.js', output);
console.log('GitHubCN '+version+' · '+Object.keys(cn).length+' 条增强词条');
