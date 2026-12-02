#!/usr/bin/env python3
"""docs: Markdown -> Org-mode 一次性转换（保留 org 为唯一源后即可弃用）。

用法：python3 docs/scripts/md2org.py [--dry-run]
"""
import os
import re
import sys

SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SRC = os.path.normpath(SRC)
DRY = '--dry-run' in sys.argv

CALLOUT = {
    'NOTE': 'NOTE', 'TIP': 'TIP', 'WARNING': 'WARNING',
    'IMPORTANT': 'IMPORTANT', 'CAUTION': 'CAUTION',
}

LANG_MAP = {
    'sh': 'bash', 'shell': 'bash', 'console': 'bash',
    'js': 'javascript', 'ts': 'typescript', 'py': 'python',
    'yml': 'yaml', 'md': 'markdown', 'jsonc': 'javascript',
    'jsx': 'javascript', 'astro': 'html', '': 'text',
}

SKIP_DIRS = {'node_modules', 'dist', 'cache', 'widget', '.vitepress', 'scripts', 'assets'}


def protect_inline(s):
    stash = []

    def rep(m):
        stash.append(m.group(1))
        return '\x00%d\x00' % (len(stash) - 1)

    s = re.sub(r'`([^`]+)`', rep, s)
    return s, stash


def restore_inline(s, stash):
    return re.sub('\x00(\\d+)\x00', lambda m: '=' + stash[int(m.group(1))] + '=', s)


def inline(s):
    s, stash = protect_inline(s)
    s = re.sub(r'!\[([^\]]*)\]\(([^)\s]+)\)', r'[[\2][\1]]', s)
    s = re.sub(r'\[([^\]]+)\]\(#([^)\s]+)\)', r'[[*\2][\1]]', s)

    def link_repl(m):
        text, url = m.group(1), m.group(2)
        if url.startswith(('/', './', '../')) and not url.startswith('//') \
                and '.' not in url.rsplit('/', 1)[-1]:
            url = url.rstrip('/') + '.html'
        return '[[%s][%s]]' % (url, text)

    s = re.sub(r'\[([^\]]+)\]\(([^)\s]+)\)', link_repl, s)

    bold = []

    def rep_bold(m):
        bold.append(m.group(1))
        return '\x01%d\x01' % (len(bold) - 1)

    s = re.sub(r'\*\*([^*]+)\*\*', rep_bold, s)
    s = re.sub(r'(?<![*\w])\*([^*\n]+)\*(?![*\w])', r'/\1/', s)
    s = re.sub('\x01(\\d+)\x01', lambda m: '*' + bold[int(m.group(1))] + '*', s)
    s = re.sub(r'~~([^~]+)~~', r'+\1+', s)
    return restore_inline(s, stash)


def convert(md):
    lines = md.split('\n')
    n = len(lines)
    i = 0
    meta = {}
    if lines and lines[0].strip() == '---':
        j = 1
        while j < n and lines[j].strip() != '---':
            j += 1
        for l in lines[1:j]:
            if ':' in l and not l.startswith(' '):
                k, v = l.split(':', 1)
                meta[k.strip()] = v.strip()
        i = j + 1

    out = []
    title = meta.get('title')
    if not title:
        for l in lines[i:]:
            m0 = re.match(r'^#\s+(.*)$', l)
            if m0:
                title = m0.group(1).strip()
                break
    if title:
        out.append('#+TITLE: ' + title)

    desc = None
    for l in lines[i:]:
        if l.strip() and not l.startswith('#') and not l.startswith('>') \
                and not l.startswith('<') and not l.startswith('|') \
                and not l.startswith('```'):
            desc = re.sub(r'[*`\[\]]|\([^)]*\)', '', l).strip()
            break
    if desc:
        out.append('#+DESCRIPTION: ' + desc[:120])
    out.append('')

    in_code = False
    code_buf = []
    code_lang = ''
    table_buf = []
    h1_done = False

    def flush_table():
        nonlocal table_buf
        if not table_buf:
            return
        rows = [r for r in table_buf if not re.match(r'^\s*\|[\s:|-]+\|\s*$', r)]
        out.extend(inline(r) for r in rows)
        out.append('')
        table_buf = []

    while i < n:
        line = lines[i]

        if line.strip().startswith('```'):
            if in_code:
                out.extend(code_buf)
                out.append('#+END_SRC')
                out.append('')
                code_buf = []
                in_code = False
            else:
                flush_table()
                lang = line.strip()[3:].strip().lower()
                lang = LANG_MAP.get(lang, lang)
                code_lang = lang or 'text'
                out.append('#+BEGIN_SRC ' + code_lang)
                in_code = True
            i += 1
            continue
        if in_code:
            code_buf.append(line)
            i += 1
            continue

        if line.strip().startswith('|'):
            table_buf.append(line)
            i += 1
            continue
        else:
            flush_table()

        m = re.match(r'^>\s*\[!(\w+)\]\s*(.*)$', line)
        if m:
            kind = CALLOUT.get(m.group(1).upper(), 'NOTE')
            out.append('#+BEGIN_' + kind)
            if m.group(2).strip():
                out.append(inline(m.group(2).strip()))
            i += 1
            while i < n and lines[i].startswith('>'):
                body = lines[i].lstrip('>').strip()
                if body:
                    out.append(inline(body))
                i += 1
            out.append('#+END_' + kind)
            out.append('')
            continue

        if line.startswith('>'):
            out.append('#+BEGIN_QUOTE')
            body = line.lstrip('>').strip()
            if body:
                out.append(inline(body))
            i += 1
            while i < n and lines[i].startswith('>'):
                b = lines[i].lstrip('>').strip()
                if b:
                    out.append(inline(b))
                i += 1
            out.append('#+END_QUOTE')
            out.append('')
            continue

        if re.match(r'^<(script|div|p|table|img|br|span|details|summary|a)\b', line) \
                or line.startswith('<!--'):
            flush_table()
            block = [line]
            i += 1
            tag = re.match(r'^<([a-zA-Z]+)', line.strip())
            if tag and not line.strip().endswith('/>') and ('</%s>' % tag.group(1)) not in line:
                while i < n:
                    block.append(lines[i])
                    if ('</%s>' % tag.group(1)) in lines[i]:
                        i += 1
                        break
                    i += 1
            out.append('#+BEGIN_EXPORT html')
            out.extend(block)
            out.append('#+END_EXPORT')
            out.append('')
            continue

        m = re.match(r'^(#{1,6})\s+(.*)$', line)
        if m:
            flush_table()
            lvl = len(m.group(1))
            text = re.sub(r'\s*\{#[^}]*\}\s*$', '', m.group(2))
            if lvl == 1 and not h1_done:
                h1_done = True
                i += 1
                continue
            depth = max(1, lvl - 1)
            out.append('*' * depth + ' ' + inline(text))
            out.append('')
            i += 1
            continue

        if re.match(r'^\s*(---|\*\*\*|___)\s*$', line):
            flush_table()
            out.append('-----')
            out.append('')
            i += 1
            continue

        m = re.match(r'^(\s*)[-*+]\s+(.*)$', line)
        if m:
            out.append(m.group(1) + '- ' + inline(m.group(2)))
            i += 1
            continue
        m = re.match(r'^(\s*)(\d+)\.\s+(.*)$', line)
        if m:
            out.append(m.group(1) + '1. ' + inline(m.group(3)))
            i += 1
            continue

        if line.strip():
            out.append(inline(line))
        elif out and out[-1] != '':
            out.append('')
        i += 1

    if in_code:
        out.extend(code_buf)
        out.append('#+END_SRC')
    flush_table()
    return '\n'.join(out).rstrip() + '\n'


def main():
    count = 0
    for root, dirs, files in os.walk(SRC):
        base = os.path.basename(root)
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS
                   and not (root == SRC and d in ('public', 'dist'))]
        for f in sorted(files):
            if not f.endswith('.md'):
                continue
            p = os.path.join(root, f)
            rel = os.path.relpath(p, SRC)
            if rel == 'index.md':
                print('跳过 index.md（首页手写）')
                continue
            org = convert(open(p, encoding='utf-8').read())
            dst = p[:-3] + '.org'
            if DRY:
                print('[dry] %s -> %s' % (rel, os.path.relpath(dst, SRC)))
            else:
                open(dst, 'w', encoding='utf-8').write(org)
                print('转换 %s' % rel)
            count += 1
    print('共 %d 个文件 -> %s' % (count, SRC))


if __name__ == '__main__':
    main()
