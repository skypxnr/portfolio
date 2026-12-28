import { h } from '../core/util.js';
import { apps } from '../core/registry.js';
import { settings, INKS } from '../core/settings.js';
import { root, resolve, HOME } from '../core/vfs.js';
import { awards, getItem, itemsIn, profile } from '../core/content.js';
import * as wm from '../core/wm.js';
import { go, openNode } from '../shell/desktop.js';

const HELP = [
  ['ls [path]', 'list a folder'], ['cd <path>', 'change folder'], ['pwd', 'print the current folder'],
  ['cat <file>', 'read a file'], ['open <name>', 'open a file, folder, or app'], ['whoami', 'who this is'],
  ['neofetch', 'this machine, at a glance'], ['awards', 'competition results'], ['contact', 'how to reach me'], ['resume', 'open the résumé'],
  ['create', 'part the hands'], ['ink <color>', Object.keys(INKS).join(', ')],
  ['history', 'what you typed'], ['clear', 'clear the screen'],
];

export function mount(win) {
  win.setTitle('Portfolio Terminal');
  win.setRoute('app/terminal');
  let cwd = HOME;
  const history = [];
  let cursor = 0;
  const out = h('div', { class: 'term-out', 'aria-live': 'polite' });
  const prompt = h('span', { class: 'term-prompt' });
  const input = h('input', { class: 'term-input', type: 'text', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', 'aria-label': 'Terminal input' });
  const screen = h('div', { class: 'terminal scroll', onclick: () => { if (!String(getSelection())) input.focus(); } }, out, h('div', { class: 'term-line' }, prompt, input));
  win.body.append(screen);

  const where = () => (cwd === HOME ? '~' : cwd.path);
  const setPrompt = () => { prompt.textContent = `guest@portfolio:${where()} $ `; };
  const print = (text, cls) => out.append(h('div', { class: `term-row${cls ? ` ${cls}` : ''}` }, text));
  const names = (node) => (node.children || []).map((c) => (c.type === 'folder' ? `${c.name}/` : c.name));
  const unquote = (s) => s.replace(/^["']|["']$/g, '');

  const commands = {
    help() { print(HELP.map(([c, d]) => `${c.padEnd(22)}${d}`).join('\n')); },
    ls(arg) {
      const node = arg ? resolve(arg, cwd) : cwd;
      if (!node) return print(`ls: ${arg}: No such file or directory`, 'term-err');
      print(node.children ? names(node).join('\n') || '' : node.name);
    },
    cd(arg) {
      const node = !arg || arg === '~' ? HOME : resolve(arg, cwd);
      if (!node) return print(`cd: no such file or directory: ${arg}`, 'term-err');
      if (node.type !== 'folder') return print(`cd: not a directory: ${arg}`, 'term-err');
      cwd = node;
    },
    pwd() { print(cwd.path); },
    cat(arg) {
      const node = arg && resolve(arg, cwd);
      if (!node) return print(`cat: ${arg || ''}: No such file or directory`, 'term-err');
      if (node.type === 'folder') return print(`cat: ${arg}: Is a directory`, 'term-err');
      print([node.name, node.kind + (node.when ? ` · ${node.when}` : ''), '', node.summary || node.text || ''].join('\n'));
    },
    open(arg) {
      if (!arg) return print('usage: open <name>', 'term-err');
      const id = Object.keys(apps).find((key) => !apps[key].hidden && (key === arg.toLowerCase() || apps[key].name.toLowerCase() === arg.toLowerCase()));
      if (id) return wm.open(id);
      const node = resolve(arg, cwd);
      if (!node) return print(`open: ${arg}: not found`, 'term-err');
      openNode(node);
    },
    whoami() { print(profile.name); },
    neofetch() {
      print(['guest@portfolio', '---------------', `Name: ${profile.name}`, 'Shell: portfolio terminal',
        `Projects: ${itemsIn('Projects').length + itemsIn('Research').length}`, `Theme: dark, ${settings.get().ink} ink`].join('\n'));
    },
    awards() { print(awards.length ? awards.map((a) => `${a.place.padEnd(12)}${a.title}${a.note ? `  (${a.note})` : ''}`).join('\n') : 'No awards listed yet.'); },
    contact() { print(getItem('contact-card').links.map((l) => `${l.label.padEnd(16)}${l.href.replace(/^mailto:|^tel:/, '')}`).join('\n') || 'No contact details yet.'); },
    resume() { wm.open('preview'); },
    ink(arg) {
      const ink = arg === 'chalk' ? 'white' : arg;
      if (!Object.hasOwn(INKS, ink)) return print(`usage: ink <${Object.keys(INKS).join('|')}>`, 'term-err');
      settings.set({ ink });
    },
    create() { go('create'); print('The hands part.'); },
    history() { print(history.map((line, i) => `${String(i + 1).padStart(4)}  ${line}`).join('\n')); },
    clear() { out.replaceChildren(); },
    echo(...args) { print(args.join(' ')); },
    date() { print(new Date().toString()); },
    exit() { win.close(); },
    sudo() { print('guest is not in the sudoers file. This incident will be reported.', 'term-err'); },
    rm() { print('rm: nothing here is yours to remove', 'term-err'); },
    vim() { print('You are now stuck in vim. Just kidding. Try: open News'); },
  };

  function run(line) {
    print(`${prompt.textContent}${line}`, 'term-echo');
    const trimmed = line.trim();
    if (!trimmed) return;
    history.push(trimmed);
    const parts = trimmed.match(/"[^"]*"|'[^']*'|\S+/g).map(unquote);
    const [name, ...rest] = parts;
    const command = commands[name];
    if (!Object.hasOwn(commands, name)) return print(`command not found: ${name}`, 'term-err');
    if (['ls', 'cd', 'cat', 'open'].includes(name)) command(rest.join(' '));
    else command(...rest);
  }

  function complete() {
    const value = input.value;
    const space = value.indexOf(' ');
    if (space < 0) {
      const hits = Object.keys(commands).filter((c) => c.startsWith(value));
      if (hits.length === 1) input.value = `${hits[0]} `;
      else if (hits.length > 1) print(hits.join('  '));
      return;
    }
    const head = value.slice(0, space + 1);
    const partial = value.slice(space + 1);
    const slash = partial.lastIndexOf('/');
    const dir = slash >= 0 ? resolve(partial.slice(0, slash) || '/', cwd) : cwd;
    const stem = partial.slice(slash + 1).toLowerCase();
    const pool = [...names(dir || root), ...(head.trim() === 'open' ? Object.values(apps).filter((a) => !a.hidden).map((a) => a.name) : [])];
    const hits = pool.filter((n) => n.toLowerCase().startsWith(stem));
    if (hits.length === 1) input.value = `${head}${slash >= 0 ? partial.slice(0, slash + 1) : ''}${hits[0]}`;
    else if (hits.length > 1) print(hits.join('  '));
  }

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      run(input.value);
      input.value = '';
      cursor = history.length;
      setPrompt();
      screen.scrollTop = screen.scrollHeight;
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      cursor = Math.max(0, cursor - 1);
      input.value = history[cursor] ?? '';
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      cursor = Math.min(history.length, cursor + 1);
      input.value = history[cursor] ?? '';
    } else if (event.key === 'Tab') {
      event.preventDefault();
      complete();
      screen.scrollTop = screen.scrollHeight;
    } else if (event.key === 'l' && event.ctrlKey) {
      event.preventDefault();
      commands.clear();
    }
  });

  setPrompt();
  input.focus({ preventScroll: true });
}
